package agents

import (
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"gitgraph/internal/procutil"
)

type Service struct {
	dataDir string
	homeDir string
	appData string
}

func NewService(baseDataDir, homeOverride string) *Service {
	home := strings.TrimSpace(homeOverride)
	if home == "" {
		if h, err := os.UserHomeDir(); err == nil && h != "" {
			home = h
		} else {
			home = os.Getenv("USERPROFILE")
		}
	}
	appData := os.Getenv("APPDATA")
	if appData == "" {
		appData = filepath.Join(home, "AppData", "Roaming")
	}
	dataDir := filepath.Join(baseDataDir, "agents")
	_ = os.MkdirAll(dataDir, 0755)
	return &Service{
		dataDir: dataDir,
		homeDir: home,
		appData: appData,
	}
}

func (s *Service) ScanAgents() ([]AgentProfile, error) {
	home := s.homeDir
	vscodeGlobal := filepath.Join(s.appData, "Code", "User", "globalStorage")
	mySkillsDir := filepath.Join(home, "Desktop", "My Skills")

	profiles := make([]AgentProfile, 0, 16)

	// 1. Antigravity (Gemini)
	{
		gRoot := filepath.Join(home, ".gemini")
		agIde := filepath.Join(home, ".antigravity-ide")
		items := []SpecItem{}
		if pathExists(gRoot) {
			addFileIfExists(filepath.Join(gRoot, "GEMINI.md"), "Rules", &items, "GEMINI.md (Global)")
			scanGenericDir(filepath.Join(gRoot, "config", "rules"), "Rules", &items)
			scanSkillDir(filepath.Join(gRoot, "config", "skills"), &items)
			scanSkillDir(filepath.Join(gRoot, "skills"), &items)
			scanGenericDir(filepath.Join(gRoot, "agents"), "Subagents", &items)
			addFileIfExists(filepath.Join(gRoot, "hooks.json"), "Hooks", &items, "hooks.json")
			scanGenericDir(filepath.Join(gRoot, "config", "global_workflows"), "Workflows", &items)
			scanGenericDir(filepath.Join(gRoot, "config", "plugins"), "Plugins", &items)
			addFileIfExists(filepath.Join(gRoot, "config", "mcp_config.json"), "MCP & Settings", &items, "")
			addFileIfExists(filepath.Join(gRoot, "config", "config.json"), "MCP & Settings", &items, "")
			addFileIfExists(filepath.Join(gRoot, "config", "import_manifest.json"), "MCP & Settings", &items, "")
			addFileIfExists(filepath.Join(gRoot, "projects.json"), "MCP & Settings", &items, "")
		}
		profiles = append(profiles, finalizeProfile("antigravity", "Antigravity (Gemini)", "AGY", "#00bcbe", []string{gRoot, agIde}, items))
	}

	// 2. Claude Code
	{
		cRoot := filepath.Join(home, ".claude")
		items := []SpecItem{}
		if pathExists(cRoot) {
			addFileIfExists(filepath.Join(cRoot, "CLAUDE.md"), "Rules", &items, "CLAUDE.md (Global)")
			scanGenericDir(filepath.Join(cRoot, "rules"), "Rules", &items)
			scanSkillDir(filepath.Join(cRoot, "skills"), &items)
			scanGenericDir(filepath.Join(cRoot, "agents"), "Subagents", &items)
			scanGenericDir(filepath.Join(cRoot, "plugins"), "Plugins", &items)
			addFileIfExists(filepath.Join(cRoot, "settings.json"), "MCP & Settings", &items, "")
			addFileIfExists(filepath.Join(cRoot, "settings.json"), "Hooks", &items, "settings.json (Hooks & Permissions)")
		}
		profiles = append(profiles, finalizeProfile("claude", "Claude Code", "CLAUDE", "#f97316", []string{cRoot}, items))
	}

	// 3. Shared Agent Hub (.agents & .agent-config)
	{
		acRoot := filepath.Join(home, ".agent-config")
		agSkills := filepath.Join(home, ".agents")
		items := []SpecItem{}
		addFileIfExists(filepath.Join(acRoot, "canonical_library.json"), "MCP & Settings", &items, "")
		addFileIfExists(filepath.Join(acRoot, "custom_agents.json"), "Subagents", &items, "")
		addFileIfExists(filepath.Join(acRoot, "master_hub.json"), "MCP & Settings", &items, "")
		addFileIfExists(filepath.Join(acRoot, "subagents_registry.json"), "Subagents", &items, "")
		scanSkillDir(filepath.Join(agSkills, "skills"), &items)
		addFileIfExists(filepath.Join(agSkills, ".skill-lock.json"), "MCP & Settings", &items, "")
		profiles = append(profiles, finalizeProfile("agent-hub", "Shared Agent Hub (.agents)", "HUB", "#a855f7", []string{agSkills, acRoot}, items))
	}

	// 4. OpenCode
	{
		ocCfg := filepath.Join(home, ".config", "opencode")
		ocDot := filepath.Join(home, ".opencode")
		items := []SpecItem{}
		scanGenericDir(filepath.Join(ocCfg, "rules"), "Rules", &items)
		scanSkillDir(filepath.Join(ocCfg, "skills"), &items)
		scanGenericDir(filepath.Join(ocCfg, "agent"), "Subagents", &items)
		addFileIfExists(filepath.Join(ocCfg, "opencode.json"), "MCP & Settings", &items, "")
		addFileIfExists(filepath.Join(ocCfg, "cli.json"), "MCP & Settings", &items, "")
		addFileIfExists(filepath.Join(ocCfg, "service.json"), "MCP & Settings", &items, "")
		addFileIfExists(filepath.Join(ocDot, "plan"), "Workflows", &items, "plan")
		profiles = append(profiles, finalizeProfile("opencode", "OpenCode", "OC", "#22c55e", []string{ocCfg, ocDot}, items))
	}

	// 5. My Skills Library
	{
		items := []SpecItem{}
		if pathExists(mySkillsDir) {
			addFileIfExists(filepath.Join(mySkillsDir, "README.md"), "Rules", &items, "README.md (Library Index)")
			scanSkillDir(mySkillsDir, &items)
			eco := filepath.Join(mySkillsDir, "Ecosystem Skills")
			if entries, err := os.ReadDir(eco); err == nil {
				for _, e := range entries {
					if e.IsDir() {
						scanSkillDir(filepath.Join(eco, e.Name()), &items)
					}
				}
			}
		}
		profiles = append(profiles, finalizeProfile("my-skills", "My Skills Library", "LIB", "#38bdf8", []string{mySkillsDir}, items))
	}

	// 6. OpenClaw
	{
		ocr := filepath.Join(home, ".openclaw")
		items := []SpecItem{}
		if pathExists(ocr) {
			scanGenericDir(filepath.Join(ocr, "agents"), "Subagents", &items)
			scanSkillDir(filepath.Join(ocr, "plugin-skills"), &items)
			scanSkillDir(filepath.Join(ocr, "skill-workshop"), &items)
			addFileIfExists(filepath.Join(ocr, "exec-approvals.json"), "Hooks", &items, "")
			scanGenericDir(filepath.Join(ocr, "workspace"), "Workflows", &items)
		}
		profiles = append(profiles, finalizeProfile("openclaw", "OpenClaw", "CLAW", "#f43f5e", []string{ocr}, items))
	}

	// 7. Kilo Code
	{
		roots := []string{
			filepath.Join(home, ".config", "kilo"),
			filepath.Join(home, ".kilocode"),
			filepath.Join(vscodeGlobal, "kilocode.kilo-code"),
		}
		items := []SpecItem{}
		for _, r := range roots {
			if pathExists(r) {
				addFileIfExists(filepath.Join(r, "kilo.jsonc"), "MCP & Settings", &items, "")
				scanGenericDir(filepath.Join(r, "rules"), "Rules", &items)
				scanSkillDir(filepath.Join(r, "skills"), &items)
				scanGenericDir(filepath.Join(r, "settings"), "MCP & Settings", &items)
			}
		}
		profiles = append(profiles, finalizeProfile("kilocode", "Kilo Code", "KILO", "#eab308", roots, items))
	}

	// 8. Cline
	{
		roots := []string{
			filepath.Join(home, ".cline"),
			filepath.Join(vscodeGlobal, "saoudrizwan.claude-dev"),
		}
		items := []SpecItem{}
		for _, r := range roots {
			if pathExists(r) {
				scanGenericDir(filepath.Join(r, "data", "settings"), "MCP & Settings", &items)
				scanGenericDir(filepath.Join(r, "settings"), "MCP & Settings", &items)
				scanGenericDir(filepath.Join(r, "rules"), "Rules", &items)
				scanSkillDir(filepath.Join(r, "skills"), &items)
			}
		}
		profiles = append(profiles, finalizeProfile("cline", "Cline", "CLINE", "#fb7185", roots, items))
	}

	// 9. Roo Code
	{
		roots := []string{
			filepath.Join(home, ".roo"),
			filepath.Join(vscodeGlobal, "rooveterinaryinc.roo-cline"),
		}
		items := []SpecItem{}
		for _, r := range roots {
			if pathExists(r) {
				scanGenericDir(filepath.Join(r, "rules"), "Rules", &items)
				scanSkillDir(filepath.Join(r, "skills"), &items)
				scanGenericDir(filepath.Join(r, "settings"), "MCP & Settings", &items)
			}
		}
		profiles = append(profiles, finalizeProfile("roocode", "Roo Code", "ROO", "#fb923c", roots, items))
	}

	// 10. Additional Detected Agents
	extras := []struct {
		id, name, badge, color string
		roots                  []string
	}{
		{"codex", "OpenAI Codex", "CODEX", "#10b981", []string{filepath.Join(home, ".codex")}},
		{"ollama", "Ollama", "OLLAMA", "#94a3b8", []string{filepath.Join(home, ".ollama")}},
		{"goose", "Goose", "GOOSE", "#ec4899", []string{filepath.Join(home, ".config", "goose")}},
		{"aider-desk", "Aider-Desk", "AIDER", "#14b8a6", []string{filepath.Join(home, ".aider-desk")}},
		{"augment", "Augment", "AUG", "#818cf8", []string{filepath.Join(home, ".augment")}},
	}
	for _, ex := range extras {
		items := []SpecItem{}
		for _, r := range ex.roots {
			if pathExists(r) {
				scanSkillDir(filepath.Join(r, "skills"), &items)
				scanGenericDir(filepath.Join(r, "rules"), "Rules", &items)
				scanGenericDir(filepath.Join(r, "agents"), "Subagents", &items)
				addFileIfExists(filepath.Join(r, "config.json"), "MCP & Settings", &items, "")
			}
		}
		profiles = append(profiles, finalizeProfile(ex.id, ex.name, ex.badge, ex.color, ex.roots, items))
	}

	sort.Slice(profiles, func(i, j int) bool {
		if profiles[i].Installed != profiles[j].Installed {
			return profiles[i].Installed
		}
		if profiles[i].TotalItems != profiles[j].TotalItems {
			return profiles[i].TotalItems > profiles[j].TotalItems
		}
		return profiles[i].DisplayName < profiles[j].DisplayName
	})

	return profiles, nil
}

func (s *Service) ReadSpecFile(path string) (string, error) {
	info, err := os.Stat(path)
	if err != nil {
		return "", fmt.Errorf("path does not exist: %s", path)
	}
	if info.IsDir() {
		lines := []string{fmt.Sprintf("Directory: %s", path), strings.Repeat("-", 64)}
		if entries, err := os.ReadDir(path); err == nil {
			for _, e := range entries {
				kind := "[FILE]"
				if e.IsDir() {
					kind = "[DIR] "
				}
				lines = append(lines, fmt.Sprintf("%s  %s", kind, e.Name()))
			}
		}
		return strings.Join(lines, "\n"), nil
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	return string(raw), nil
}

func (s *Service) WriteSpecFile(path, content string, createBackup, allowProtected bool) (string, error) {
	if isProtectedConfigPath(path) && !allowProtected {
		return "", fmt.Errorf("protected MCP/settings file is read-only by default; unlock editing first")
	}
	if info, err := os.Stat(path); err == nil && info.IsDir() {
		return "", fmt.Errorf("cannot write text directly to a directory path")
	}
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		return "", err
	}
	if createBackup {
		if raw, err := os.ReadFile(path); err == nil {
			_ = os.WriteFile(path+".bak", raw, 0644)
		}
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, []byte(content), 0644); err != nil {
		return "", err
	}
	if err := os.Rename(tmp, path); err != nil {
		if err2 := os.WriteFile(path, []byte(content), 0644); err2 != nil {
			return "", err2
		}
		_ = os.Remove(tmp)
	}
	return fmt.Sprintf("Saved %s (%d bytes)", filepath.Base(path), len(content)), nil
}

func (s *Service) ToggleSpecItem(path string) (string, error) {
	if _, err := os.Lstat(path); err != nil {
		return "", fmt.Errorf("target path not found: %s", path)
	}
	target := path
	if strings.EqualFold(filepath.Base(path), "SKILL.md") {
		target = filepath.Dir(path)
	}
	fname := filepath.Base(target)
	parent := filepath.Dir(target)
	var newTarget string
	if strings.HasSuffix(fname, ".disabled") {
		newTarget = filepath.Join(parent, strings.TrimSuffix(fname, ".disabled"))
	} else {
		newTarget = filepath.Join(parent, fname+".disabled")
	}
	if err := os.Rename(target, newTarget); err != nil {
		return "", fmt.Errorf("toggle failed: %w", err)
	}
	return newTarget, nil
}

func (s *Service) ResolveAgentSkillDir(targetAgentID, skillSlug string) string {
	home := s.homeDir
	cleanSlug := normalizeKey(skillSlug)
	switch targetAgentID {
	case "antigravity":
		return filepath.Join(home, ".gemini", "config", "skills", cleanSlug)
	case "claude":
		return filepath.Join(home, ".claude", "skills", cleanSlug)
	case "agent-hub":
		return filepath.Join(home, ".agents", "skills", cleanSlug)
	case "opencode":
		return filepath.Join(home, ".config", "opencode", "skills", cleanSlug)
	case "kilocode":
		return filepath.Join(home, ".config", "kilo", "skills", cleanSlug)
	case "roocode":
		return filepath.Join(home, ".roo", "skills", cleanSlug)
	case "cline":
		return filepath.Join(home, ".cline", "skills", cleanSlug)
	case "openclaw":
		return filepath.Join(home, ".openclaw", "plugin-skills", cleanSlug)
	case "codex":
		return filepath.Join(home, ".codex", "skills", cleanSlug)
	case "my-skills":
		return filepath.Join(home, "Desktop", "My Skills", cleanSlug)
	default:
		return filepath.Join(home, "."+targetAgentID, "skills", cleanSlug)
	}
}

// SyncSkillJunction creates zero-token Windows NTFS Directory Junctions (mklink /J)
// pointing target agent skill folders directly at one canonical source directory.
func (s *Service) SyncSkillJunction(sourcePath, skillName string, targetAgentIDs []string, dryRun bool) (*JunctionSyncResult, error) {
	sourceDir := sourcePath
	if strings.EqualFold(filepath.Base(sourcePath), "SKILL.md") {
		sourceDir = filepath.Dir(sourcePath)
	}
	absSource, err := filepath.Abs(sourceDir)
	if err != nil {
		return nil, err
	}
	info, err := os.Stat(absSource)
	if err != nil || !info.IsDir() {
		return nil, fmt.Errorf("junction source must be an existing skill directory: %s", absSource)
	}
	if strings.TrimSpace(skillName) == "" {
		skillName = filepath.Base(absSource)
	}
	// Resolve real source if the selected item is itself already a junction
	if resolved, err := filepath.EvalSymlinks(absSource); err == nil && resolved != "" {
		absSource = resolved
	}

	stamp := time.Now().Format("20060102-150405")
	backupRoot := filepath.Join(s.dataDir, "backups", "junctions", stamp)

	res := &JunctionSyncResult{
		Ok:        true,
		SourceDir: absSource,
		SkillName: skillName,
		DryRun:    dryRun,
		Results:   make([]JunctionTargetResult, 0, len(targetAgentIDs)),
	}

	linkedCount := 0
	for _, agentID := range targetAgentIDs {
		targetDir := s.ResolveAgentSkillDir(agentID, skillName)
		absTarget, _ := filepath.Abs(targetDir)

		if strings.EqualFold(filepath.Clean(absTarget), filepath.Clean(absSource)) {
			res.Results = append(res.Results, JunctionTargetResult{
				AgentID:    agentID,
				TargetPath: absTarget,
				Status:     "skipped",
				Message:    "Already the canonical source directory",
			})
			continue
		}

		isJunc, linkDest := detectJunction(absTarget)
		if isJunc && strings.EqualFold(filepath.Clean(linkDest), filepath.Clean(absSource)) {
			res.Results = append(res.Results, JunctionTargetResult{
				AgentID:    agentID,
				TargetPath: absTarget,
				Status:     "already_linked",
				Message:    "Already junctioned to canonical source",
			})
			linkedCount++
			continue
		}

		if dryRun {
			res.Results = append(res.Results, JunctionTargetResult{
				AgentID:    agentID,
				TargetPath: absTarget,
				Status:     "simulated",
				Message:    fmt.Sprintf("Dry-run: mklink /J %q %q", absTarget, absSource),
			})
			linkedCount++
			continue
		}

		if err := os.MkdirAll(filepath.Dir(absTarget), 0755); err != nil {
			res.Ok = false
			res.Results = append(res.Results, JunctionTargetResult{
				AgentID:    agentID,
				TargetPath: absTarget,
				Status:     "error",
				Message:    err.Error(),
			})
			continue
		}

		var backupPath string
		if _, statErr := os.Lstat(absTarget); statErr == nil {
			if isJunc {
				// Safe unlink of existing junction without touching its target contents
				if err := removeJunctionOnly(absTarget); err != nil {
					res.Ok = false
					res.Results = append(res.Results, JunctionTargetResult{
						AgentID:    agentID,
						TargetPath: absTarget,
						Status:     "error",
						Message:    fmt.Sprintf("failed to unlink old junction: %v", err),
					})
					continue
				}
			} else {
				// Back up physical duplicate directory before replacing with junction
				backupPath = filepath.Join(backupRoot, fmt.Sprintf("%s-%s", agentID, normalizeKey(skillName)))
				if err := copyDirRecursive(absTarget, backupPath); err != nil {
					res.Ok = false
					res.Results = append(res.Results, JunctionTargetResult{
						AgentID:    agentID,
						TargetPath: absTarget,
						Status:     "error",
						Message:    fmt.Sprintf("backup failed before junction replace: %v", err),
					})
					continue
				}
				if err := os.RemoveAll(absTarget); err != nil {
					res.Ok = false
					res.Results = append(res.Results, JunctionTargetResult{
						AgentID:    agentID,
						TargetPath: absTarget,
						Status:     "error",
						Message:    fmt.Sprintf("failed removing old directory after backup: %v", err),
					})
					continue
				}
			}
		}

		if err := createNTFSJunction(absTarget, absSource); err != nil {
			res.Ok = false
			res.Results = append(res.Results, JunctionTargetResult{
				AgentID:    agentID,
				TargetPath: absTarget,
				Status:     "error",
				Message:    err.Error(),
			})
			continue
		}

		linkedCount++
		msg := "Junction linked (0-token single source of truth)"
		if backupPath != "" {
			msg = "Backed up old copy and linked junction"
		}
		res.Results = append(res.Results, JunctionTargetResult{
			AgentID:    agentID,
			TargetPath: absTarget,
			Status:     "linked",
			BackupPath: backupPath,
			Message:    msg,
		})
	}

	if dryRun {
		res.Summary = fmt.Sprintf("Dry-run simulated %d junction target(s) for '%s'.", linkedCount, skillName)
	} else {
		res.Summary = fmt.Sprintf("Synced '%s' to %d target agent(s) via zero-token junctions.", skillName, linkedCount)
	}
	return res, nil
}

func (s *Service) CollectAgentContextBundle(agentID string, maxCharsPerFile int) (string, error) {
	if maxCharsPerFile <= 0 {
		maxCharsPerFile = 1800
	}
	profiles, err := s.ScanAgents()
	if err != nil {
		return "", err
	}
	var prof *AgentProfile
	for i := range profiles {
		if profiles[i].AgentID == agentID {
			prof = &profiles[i]
			break
		}
	}
	if prof == nil {
		return "", fmt.Errorf("agent '%s' not found", agentID)
	}

	lines := []string{
		fmt.Sprintf("# AGENT PROFILE: %s (%s)", prof.DisplayName, prof.AgentID),
		fmt.Sprintf("Primary Root: %s", prof.PrimaryRoot),
		fmt.Sprintf("Stats: %d items | ~%d active tokens | %d bloated | %d duplicate | %d junctions",
			prof.TotalItems, prof.TotalTokens, prof.BloatedCount, prof.DuplicateCount, prof.JunctionCount),
		"",
	}

	for _, item := range prof.Items {
		if !item.Enabled {
			continue
		}
		lines = append(lines, fmt.Sprintf("## [%s] %s (~%d tok, %s, junction=%v)",
			item.Category, item.Name, item.TokenEstimate, item.HealthStatus, item.IsJunction))
		if item.Category == "Skills" {
			lines = append(lines, "Summary: "+item.SummarySnippet)
		} else if raw, err := os.ReadFile(item.Path); err == nil {
			txt := string(raw)
			if len(txt) > maxCharsPerFile {
				txt = txt[:maxCharsPerFile] + "\n...[truncated]..."
			}
			lines = append(lines, txt)
		}
		lines = append(lines, "")
	}
	return strings.Join(lines, "\n"), nil
}

// --- Helpers ---

func pathExists(p string) bool {
	_, err := os.Stat(p)
	return err == nil
}

func normalizeKey(name string) string {
	s := strings.TrimSuffix(name, ".disabled")
	s = strings.TrimSuffix(s, ".md")
	s = strings.TrimSuffix(s, ".json")
	s = strings.TrimSuffix(s, ".jsonc")
	s = strings.ToLower(strings.TrimSpace(s))
	s = strings.ReplaceAll(s, "_", "-")
	s = strings.ReplaceAll(s, " ", "-")
	return s
}

func isProtectedConfigPath(path string) bool {
	base := strings.ToLower(filepath.Base(path))
	switch base {
	case "mcp_config.json", "settings.json", "opencode.json", "kilo.jsonc", "hooks.json", "exec-approvals.json", "config.json":
		return true
	default:
		return false
	}
}

func detectJunction(path string) (bool, string) {
	checkPath := path
	if strings.EqualFold(filepath.Base(path), "SKILL.md") {
		checkPath = filepath.Dir(path)
	}
	info, err := os.Lstat(checkPath)
	if err != nil {
		return false, ""
	}
	if info.Mode()&os.ModeSymlink != 0 {
		if target, err := os.Readlink(checkPath); err == nil && target != "" {
			return true, target
		}
		return true, ""
	}
	if target, err := os.Readlink(checkPath); err == nil && target != "" {
		return true, target
	}
	return false, ""
}

func removeJunctionOnly(path string) error {
	if err := os.Remove(path); err == nil {
		return nil
	}
	cmd := exec.Command("cmd.exe", "/c", "rmdir", path)
	procutil.HideConsoleWindow(cmd)
	out, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("%v: %s", err, strings.TrimSpace(string(out)))
	}
	return nil
}

func createNTFSJunction(linkPath, targetDir string) error {
	cmd := exec.Command("cmd.exe", "/c", "mklink", "/J", linkPath, targetDir)
	procutil.HideConsoleWindow(cmd)
	out, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("mklink /J failed: %v (%s)", err, strings.TrimSpace(string(out)))
	}
	return nil
}

func copyDirRecursive(src, dst string) error {
	return filepath.Walk(src, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		rel, err := filepath.Rel(src, path)
		if err != nil {
			return err
		}
		target := filepath.Join(dst, rel)
		if info.IsDir() {
			return os.MkdirAll(target, 0755)
		}
		if err := os.MkdirAll(filepath.Dir(target), 0755); err != nil {
			return err
		}
		in, err := os.Open(path)
		if err != nil {
			return err
		}
		defer in.Close()
		out, err := os.Create(target)
		if err != nil {
			return err
		}
		defer out.Close()
		_, err = io.Copy(out, in)
		return err
	})
}

func inspectFileHealthAndTokens(path, category, itemType string) (int64, int, string, string, string) {
	info, err := os.Stat(path)
	if err != nil {
		return 0, 0, "Clean", "", ""
	}
	if info.IsDir() {
		return 0, 0, "Clean", "Directory package", path
	}

	sizeBytes := info.Size()
	raw, _ := os.ReadFile(path)
	content := string(raw)
	tokenEst := len(content) / 4

	snippet := ""
	hasFrontmatter := false
	descTokens := tokenEst

	if strings.HasPrefix(content, "---") {
		if endIdx := strings.Index(content[3:], "---"); endIdx >= 0 {
			hasFrontmatter = true
			yamlBlock := content[3 : 3+endIdx]
			for _, line := range strings.Split(yamlBlock, "\n") {
				trimmed := strings.TrimSpace(line)
				if rest, ok := strings.CutPrefix(trimmed, "description:"); ok {
					clean := strings.Trim(strings.TrimSpace(rest), `"'`)
					if clean != "" && clean != ">-" && clean != ">" && clean != "|" {
						snippet = clean
					}
				} else if snippet == "" && !strings.HasPrefix(trimmed, "name:") && trimmed != "" && !strings.Contains(trimmed, ":") {
					snippet += trimmed + " "
				}
			}
			snippet = strings.TrimSpace(snippet)
			if len(snippet) > 0 {
				descTokens = len(snippet) / 4
			}
		}
	}

	if snippet == "" {
		collected := []string{}
		for _, line := range strings.Split(content, "\n") {
			t := strings.TrimSpace(line)
			if t == "" || strings.HasPrefix(t, "---") || strings.HasPrefix(t, "#") {
				continue
			}
			collected = append(collected, t)
			if len(collected) >= 2 {
				break
			}
		}
		snippet = strings.Join(collected, " ")
	}
	if len(snippet) > 180 {
		snippet = snippet[:180] + "..."
	}

	healthStatus := "Clean"
	healthNote := "Within optimal token thresholds."
	if category == "Skills" && itemType == "SKILL.md" && !hasFrontmatter {
		healthStatus = "Missing Frontmatter"
		healthNote = "SKILL.md is missing opening/closing YAML --- frontmatter."
	} else if category == "Skills" && descTokens > 65 {
		healthStatus = "Bloated"
		healthNote = fmt.Sprintf("Frontmatter description is ~%d tokens (recommended <= 50).", descTokens)
	} else if tokenEst > 2500 {
		healthStatus = "Bloated"
		healthNote = fmt.Sprintf("Large specification (~%d tokens). Candidate for compaction.", tokenEst)
	}

	effectiveTokens := tokenEst
	if category == "Skills" && descTokens > 0 {
		effectiveTokens = descTokens
	}
	return sizeBytes, effectiveTokens, healthStatus, healthNote, snippet
}

func pushSpecItem(items *[]SpecItem, category, name, path, itemType string, enabled bool) {
	sizeBytes, tok, health, note, snippet := inspectFileHealthAndTokens(path, category, itemType)
	isJunc, linkTarget := detectJunction(path)
	*items = append(*items, SpecItem{
		ID:             fmt.Sprintf("%s::%s::%s", category, name, path),
		Category:       category,
		Name:           name,
		Path:           path,
		ItemType:       itemType,
		Enabled:        enabled,
		ReadOnly:       isProtectedConfigPath(path),
		IsJunction:     isJunc,
		LinkTarget:     linkTarget,
		SizeBytes:      sizeBytes,
		TokenEstimate:  tok,
		HealthStatus:   health,
		HealthNote:     note,
		SummarySnippet: snippet,
	})
}

func scanSkillDir(skillsDir string, items *[]SpecItem) {
	entries, err := os.ReadDir(skillsDir)
	if err != nil {
		return
	}
	sort.Slice(entries, func(i, j int) bool { return entries[i].Name() < entries[j].Name() })
	for _, entry := range entries {
		fname := entry.Name()
		if strings.HasPrefix(fname, ".") ||
			strings.HasPrefix(fname, "_") ||
			strings.EqualFold(fname, "agent-atlas") ||
			strings.EqualFold(fname, "Agent Atlas") ||
			strings.EqualFold(fname, "Ecosystem Skills") {
			continue
		}
		fullPath := filepath.Join(skillsDir, fname)
		info, err := os.Stat(fullPath)
		if err != nil {
			continue
		}
		if info.IsDir() {
			isDisabled := strings.HasSuffix(fname, ".disabled")
			cleanName := strings.TrimSuffix(fname, ".disabled")
			skillMd := filepath.Join(fullPath, "SKILL.md")
			if pathExists(skillMd) {
				pushSpecItem(items, "Skills", cleanName, skillMd, "SKILL.md", !isDisabled)
			} else {
				pushSpecItem(items, "Skills", cleanName, fullPath, "folder", !isDisabled)
			}
		} else {
			ext := strings.ToLower(strings.TrimPrefix(filepath.Ext(fname), "."))
			if (ext == "md" || ext == "json" || ext == "yaml" || ext == "yml") && !strings.EqualFold(fname, "README.md") {
				isDisabled := strings.HasSuffix(fname, ".disabled")
				pushSpecItem(items, "Skills", fname, fullPath, "file", !isDisabled)
			}
		}
	}
}

func scanGenericDir(targetDir, category string, items *[]SpecItem) {
	entries, err := os.ReadDir(targetDir)
	if err != nil {
		return
	}
	sort.Slice(entries, func(i, j int) bool { return entries[i].Name() < entries[j].Name() })
	for _, entry := range entries {
		fname := entry.Name()
		if strings.HasPrefix(fname, ".") {
			continue
		}
		fullPath := filepath.Join(targetDir, fname)
		info, err := os.Stat(fullPath)
		if err != nil {
			continue
		}
		isDisabled := strings.HasSuffix(fname, ".disabled")
		if !info.IsDir() {
			pushSpecItem(items, category, fname, fullPath, "file", !isDisabled)
		} else {
			rep := fullPath
			for _, cand := range []string{"SKILL.md", "README.md", "plugin.json", "package.json", "manifest.json"} {
				p := filepath.Join(fullPath, cand)
				if pathExists(p) {
					rep = p
					break
				}
			}
			pushSpecItem(items, category, fname, rep, "folder", !isDisabled)
		}
	}
}

func addFileIfExists(path, category string, items *[]SpecItem, label string) {
	info, err := os.Stat(path)
	if err != nil || info.IsDir() {
		return
	}
	name := label
	if name == "" {
		name = filepath.Base(path)
	}
	pushSpecItem(items, category, name, path, "file", true)
}

func finalizeProfile(agentID, displayName, badge, accentColor string, roots []string, items []SpecItem) AgentProfile {
	installed := false
	primaryRoot := ""
	for _, r := range roots {
		if pathExists(r) {
			installed = true
			if primaryRoot == "" {
				primaryRoot = r
			}
		}
	}
	if primaryRoot == "" && len(roots) > 0 {
		primaryRoot = roots[0]
	}

	type catKey struct{ cat, key string }
	keyMap := make(map[catKey][]int)
	for idx, it := range items {
		k := catKey{cat: it.Category, key: normalizeKey(it.Name)}
		keyMap[k] = append(keyMap[k], idx)
	}

	dupGroups := []DuplicateGroup{}
	dupCount := 0
	for ck, indices := range keyMap {
		if len(indices) > 1 {
			dupCount += len(indices) - 1
			paths := make([]string, 0, len(indices))
			for _, i := range indices {
				paths = append(paths, items[i].Path)
				if items[i].HealthStatus == "Clean" {
					items[i].HealthStatus = "Duplicate"
					items[i].HealthNote = fmt.Sprintf("Overlapping '%s' definition found in %d locations inside this agent.", ck.key, len(indices))
				}
			}
			dupGroups = append(dupGroups, DuplicateGroup{
				CanonicalKey: ck.key,
				Category:     ck.cat,
				Count:        len(indices),
				Paths:        paths,
			})
		}
	}
	sort.Slice(dupGroups, func(i, j int) bool { return dupGroups[i].CanonicalKey < dupGroups[j].CanonicalKey })

	counts := map[string]int{
		"Rules": 0, "Skills": 0, "Subagents": 0, "Hooks": 0,
		"Workflows": 0, "Plugins": 0, "MCP & Settings": 0,
	}
	totalTokens := 0
	bloatedCount := 0
	junctionCount := 0
	for _, it := range items {
		counts[it.Category]++
		if it.Enabled {
			totalTokens += it.TokenEstimate
		}
		if it.HealthStatus == "Bloated" || it.HealthStatus == "Missing Frontmatter" {
			bloatedCount++
		}
		if it.IsJunction {
			junctionCount++
		}
	}

	return AgentProfile{
		AgentID:         agentID,
		DisplayName:     displayName,
		Badge:           badge,
		AccentColor:     accentColor,
		PrimaryRoot:     primaryRoot,
		RootPaths:       roots,
		Installed:       installed,
		TotalItems:      len(items),
		TotalTokens:     totalTokens,
		BloatedCount:    bloatedCount,
		DuplicateCount:  dupCount,
		JunctionCount:   junctionCount,
		Counts:          counts,
		Items:           items,
		DuplicateGroups: dupGroups,
	}
}
