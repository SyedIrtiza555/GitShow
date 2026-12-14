package buffmap

import (
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"
)

type Service struct {
	homeDir string
}

func NewService(homeOverride string) *Service {
	home := strings.TrimSpace(homeOverride)
	if home == "" {
		if h, err := os.UserHomeDir(); err == nil && h != "" {
			home = h
		} else {
			home = os.Getenv("USERPROFILE")
		}
	}
	return &Service{homeDir: home}
}

func (s *Service) buffHome() string {
	if env := strings.TrimSpace(os.Getenv("BUFF_HOME")); env != "" {
		return env
	}
	return filepath.Join(s.homeDir, ".buff")
}

func (s *Service) GetGlobalProfile() (*GlobalBuffProfile, error) {
	bh := s.buffHome()
	stylePath := filepath.Join(bh, "coding-style.md")
	habitsPath := filepath.Join(bh, "coding-habits.md")

	styleRaw, _ := os.ReadFile(stylePath)
	habitsRaw, _ := os.ReadFile(habitsPath)

	return &GlobalBuffProfile{
		BuffHome:         bh,
		CodingStylePath:  stylePath,
		CodingStyle:      string(styleRaw),
		CodingHabitsPath: habitsPath,
		CodingHabits:     string(habitsRaw),
	}, nil
}

func (s *Service) SaveGlobalProfile(fileName, content string) (string, error) {
	clean := filepath.Base(strings.TrimSpace(fileName))
	if clean != "coding-style.md" && clean != "coding-habits.md" {
		return "", fmt.Errorf("unsupported global buff file: %s", clean)
	}
	bh := s.buffHome()
	target := filepath.Join(bh, clean)
	if err := atomicWriteWithBackup(target, content, filepath.Join(bh, "backups")); err != nil {
		return "", err
	}
	return fmt.Sprintf("Saved %s", target), nil
}

func (s *Service) ScanWorkspace(repoPath string) (*BuffWorkspaceDetail, error) {
	cleanRepo := filepath.Clean(strings.TrimSpace(repoPath))
	if cleanRepo == "" || cleanRepo == "." {
		return nil, fmt.Errorf("repository path is required")
	}
	info, err := os.Stat(cleanRepo)
	if err != nil || !info.IsDir() {
		return nil, fmt.Errorf("workspace directory not found: %s", cleanRepo)
	}

	detail := &BuffWorkspaceDetail{
		RepoPath:    cleanRepo,
		ProjectName: filepath.Base(cleanRepo),
		ActiveSpecs: []string{},
		CoreItems:   []BuffCoreItem{},
		SafetyFloor: []string{},
		CutList:     []string{},
		Chunks:      []BuffChunk{},
		LatNodes:    []LatNode{},
		Findings:    []BuffDoctorFinding{},
	}

	buffDir := filepath.Join(cleanRepo, ".buff")
	latDir := filepath.Join(cleanRepo, "lat.md")
	detail.HasBuff = dirExists(buffDir)
	detail.HasLat = dirExists(latDir)

	// Measure total text source footprint of repository for accurate Token Savings %
	detail.TotalRepoFiles, detail.TotalRepoTokens, detail.LatAnchorCount = measureRepoFootprint(cleanRepo)

	// Read .buff/ files
	if raw, err := os.ReadFile(filepath.Join(buffDir, "state.md")); err == nil {
		detail.StateRaw = string(raw)
		parseStateMarkdown(detail.StateRaw, detail)
	}
	if raw, err := os.ReadFile(filepath.Join(buffDir, "map.md")); err == nil {
		detail.MapRaw = string(raw)
		detail.Chunks = parseMapMarkdown(detail.MapRaw, cleanRepo, detail.TotalRepoTokens)
	}
	if raw, err := os.ReadFile(filepath.Join(buffDir, "arch.md")); err == nil {
		detail.ArchRaw = string(raw)
	}

	// Calculate average chunk tokens & token savings %
	if len(detail.Chunks) > 0 {
		sumTok := 0
		sumSave := 0
		for _, c := range detail.Chunks {
			sumTok += c.EstTokens
			sumSave += c.SavingsPercent
		}
		detail.AvgChunkTokens = sumTok / len(detail.Chunks)
		detail.AvgSavingsPercent = sumSave / len(detail.Chunks)
	}

	// Scan lat.md/
	if detail.HasLat {
		detail.LatNodes = scanLatDir(latDir, cleanRepo)
	}

	// Run deterministic Buff Doctor checks (0 tokens)
	detail.Findings = s.runDeterministicDoctor(detail)

	return detail, nil
}

func (s *Service) InitWorkspace(repoPath, projectName, goal string) (*BuffWorkspaceDetail, error) {
	cleanRepo := filepath.Clean(strings.TrimSpace(repoPath))
	if !dirExists(cleanRepo) {
		return nil, fmt.Errorf("workspace directory not found: %s", cleanRepo)
	}
	if strings.TrimSpace(projectName) == "" {
		projectName = filepath.Base(cleanRepo)
	}
	if strings.TrimSpace(goal) == "" {
		goal = "Maintain single-source-of-truth low-token codebase mapping"
	}

	buffDir := filepath.Join(cleanRepo, ".buff")
	latDir := filepath.Join(cleanRepo, "lat.md")
	backupDir := filepath.Join(buffDir, "backups")

	statePath := filepath.Join(buffDir, "state.md")
	if !fileExists(statePath) {
		stateTpl := fmt.Sprintf(`# Buff State

- **Project**: %s | **Track**: feature | **Start**: scratch | **App Type**: single-instance
- **Branch**: main -> main | **Gate**: SPECIFY
- **Goal**: %s
- **Active Specs**: none
- **Next**: SPECIFY

## 80/20 Core
- [ ] `+"`S01`"+`: Define core capability chunks in .buff/map.md

## Safety Floor
- Never mutate repository files passively without explicit user action.
- Use atomic writes with backups for persistent local state.

## Cut List
- Avoid speculative abstractions or full-repo context dumps.
`, projectName, goal)
		if err := atomicWriteWithBackup(statePath, stateTpl, backupDir); err != nil {
			return nil, err
		}
	}

	mapPath := filepath.Join(buffDir, "map.md")
	if !fileExists(mapPath) {
		mapTpl := `# Buff Spec Map

| ID | Capability | Mounted In | Code Chunk | Spec Anchor |
| :--- | :--- | :--- | :--- | :--- |
| ` + "`S01`" + ` | Core Entry Point | ` + "`App`" + ` | ` + "`README.md`" + ` | ` + "`architecture#Overview`" + ` |
`
		if err := atomicWriteWithBackup(mapPath, mapTpl, backupDir); err != nil {
			return nil, err
		}
	}

	archPath := filepath.Join(buffDir, "arch.md")
	if !fileExists(archPath) {
		archTpl := fmt.Sprintf(`# Buff Arch Blueprint

- **Project**: %s
- **Run / Verify**: dev=TBD | build=TBD | test=TBD

## Entities & Class Workflows
| Entity / Class | Role | Workflow / Lifecycle | Key File |
| :--- | :--- | :--- | :--- |
`, projectName)
		if err := atomicWriteWithBackup(archPath, archTpl, backupDir); err != nil {
			return nil, err
		}
	}

	latIndex := filepath.Join(latDir, "lat.md")
	if !fileExists(latIndex) {
		latTpl := fmt.Sprintf(`# %s Knowledge Graph

Directory index for low-token architecture and test specifications.

- [[architecture]] — High-level module boundaries and invariants
`, projectName)
		if err := atomicWriteWithBackup(latIndex, latTpl, backupDir); err != nil {
			return nil, err
		}
	}

	return s.ScanWorkspace(cleanRepo)
}

func (s *Service) SaveBuffFile(repoPath, relPath, content string) (string, error) {
	cleanRepo := filepath.Clean(strings.TrimSpace(repoPath))
	cleanRel := filepath.Clean(strings.TrimSpace(relPath))
	if !strings.HasPrefix(cleanRel, ".buff"+string(os.PathSeparator)) &&
		!strings.HasPrefix(cleanRel, "lat.md"+string(os.PathSeparator)) {
		return "", fmt.Errorf("only .buff/ and lat.md/ files can be edited via Buff Map")
	}
	target := filepath.Join(cleanRepo, cleanRel)
	backupDir := filepath.Join(cleanRepo, ".buff", "backups")
	if err := atomicWriteWithBackup(target, content, backupDir); err != nil {
		return "", err
	}
	return fmt.Sprintf("Saved %s", cleanRel), nil
}

func (s *Service) BuildChunkContextPack(repoPath, specID string) (string, error) {
	detail, err := s.ScanWorkspace(repoPath)
	if err != nil {
		return "", err
	}

	var target *BuffChunk
	for i := range detail.Chunks {
		if strings.EqualFold(detail.Chunks[i].ID, strings.TrimSpace(specID)) {
			target = &detail.Chunks[i]
			break
		}
	}

	lines := []string{
		fmt.Sprintf("[ BUFF HUD  ] PROJECT: %s | GATE: %s | BRANCH: %s", detail.ProjectName, nonEmpty(detail.Gate, "UNMAPPED"), nonEmpty(detail.Branch, "local")),
		fmt.Sprintf("[ CONTEXT   ] SPEC: %s | CHUNKS: %d | REPO_TOKENS: ~%d", nonEmpty(specID, "OVERVIEW"), len(detail.Chunks), detail.TotalRepoTokens),
		fmt.Sprintf("[ OBJECTIVE ] %s", nonEmpty(detail.Goal, "Execute scoped task with minimal tokens")),
		"",
	}

	if target != nil {
		lines = append(lines,
			fmt.Sprintf("## Active Chunk: `%s` — %s", target.ID, target.Capability),
			fmt.Sprintf("- **Mounted In (Chesterton's Fence)**: %s", strings.Join(target.MountedIn, ", ")),
			fmt.Sprintf("- **Spec Anchor**: `%s`", nonEmpty(target.SpecAnchor, "-")),
			fmt.Sprintf("- **Token Footprint**: ~%d tokens (saves ~%d%% vs scanning full repo)", target.EstTokens, target.SavingsPercent),
			"- **Code Chunk Files**:",
		)
		for _, f := range target.CodeFiles {
			lines = append(lines, fmt.Sprintf("  - `%s`", f))
		}
		if len(target.MissingFiles) > 0 {
			lines = append(lines, "- **Missing Files Flagged**: "+strings.Join(target.MissingFiles, ", "))
		}
		lines = append(lines, "")
	}

	if len(detail.SafetyFloor) > 0 {
		lines = append(lines, "## Safety Floor (Immutable)")
		for _, sf := range detail.SafetyFloor {
			lines = append(lines, "- "+sf)
		}
		lines = append(lines, "")
	}

	if len(detail.CutList) > 0 {
		lines = append(lines, "## Cut List (Do Not Re-Propose)")
		for _, cl := range detail.CutList {
			lines = append(lines, "- "+cl)
		}
		lines = append(lines, "")
	}

	// Include concise arch summary (first 25 lines)
	if strings.TrimSpace(detail.ArchRaw) != "" {
		archLines := strings.Split(strings.TrimSpace(detail.ArchRaw), "\n")
		if len(archLines) > 25 {
			archLines = archLines[:25]
		}
		lines = append(lines, "## Architecture Summary", strings.Join(archLines, "\n"), "")
	}

	lines = append(lines, "## Agent Handoff Directive",
		"Read ONLY the files listed under `Code Chunk Files` and verify all `Mounted In` surfaces before editing. Do NOT scan unrelated repository directories.")

	return strings.Join(lines, "\n"), nil
}

// --- Parsers & Helpers ---

func parseStateMarkdown(raw string, d *BuffWorkspaceDetail) {
	section := ""
	reBoldKV := regexp.MustCompile(`\*\*([^*]+)\*\*:\s*([^|\r\n]+)`)
	for _, line := range strings.Split(strings.ReplaceAll(raw, "\r\n", "\n"), "\n") {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "## ") {
			section = strings.ToLower(strings.TrimSpace(strings.TrimPrefix(trimmed, "## ")))
			continue
		}
		if section == "" && strings.HasPrefix(trimmed, "-") {
			matches := reBoldKV.FindAllStringSubmatch(trimmed, -1)
			for _, m := range matches {
				k := strings.ToLower(strings.TrimSpace(m[1]))
				v := strings.TrimSpace(m[2])
				switch k {
				case "project":
					if v != "" {
						d.ProjectName = v
					}
				case "track":
					d.Track = v
				case "branch":
					d.Branch = v
				case "gate":
					d.Gate = v
				case "goal":
					d.Goal = v
				case "next":
					d.NextGate = v
				case "active specs":
					for _, sp := range strings.Split(v, ",") {
						clean := strings.Trim(strings.TrimSpace(sp), "`")
						if clean != "" && !strings.EqualFold(clean, "none") {
							d.ActiveSpecs = append(d.ActiveSpecs, clean)
						}
					}
				}
			}
			continue
		}

		if strings.Contains(section, "80/20") {
			if rest, ok := strings.CutPrefix(trimmed, "- [x]"); ok {
				d.CoreItems = append(d.CoreItems, BuffCoreItem{Text: strings.TrimSpace(rest), Done: true})
				d.CoreDone++
				d.CoreTotal++
			} else if rest, ok := strings.CutPrefix(trimmed, "- [X]"); ok {
				d.CoreItems = append(d.CoreItems, BuffCoreItem{Text: strings.TrimSpace(rest), Done: true})
				d.CoreDone++
				d.CoreTotal++
			} else if rest, ok := strings.CutPrefix(trimmed, "- [ ]"); ok {
				d.CoreItems = append(d.CoreItems, BuffCoreItem{Text: strings.TrimSpace(rest), Done: false})
				d.CoreTotal++
			}
		} else if strings.Contains(section, "safety floor") {
			if rest, ok := strings.CutPrefix(trimmed, "- "); ok {
				d.SafetyFloor = append(d.SafetyFloor, strings.TrimSpace(rest))
			}
		} else if strings.Contains(section, "cut list") {
			if rest, ok := strings.CutPrefix(trimmed, "- "); ok {
				d.CutList = append(d.CutList, strings.TrimSpace(rest))
			}
		}
	}
}

func parseMapMarkdown(raw, repoRoot string, totalRepoTokens int) []BuffChunk {
	chunks := []BuffChunk{}
	for _, line := range strings.Split(strings.ReplaceAll(raw, "\r\n", "\n"), "\n") {
		trimmed := strings.TrimSpace(line)
		if !strings.HasPrefix(trimmed, "|") || !strings.HasSuffix(trimmed, "|") {
			continue
		}
		inner := strings.Trim(trimmed, "|")
		cols := strings.Split(inner, "|")
		if len(cols) < 4 {
			continue
		}
		id := strings.Trim(strings.TrimSpace(cols[0]), "` ")
		if id == "" || strings.EqualFold(id, "ID") || strings.HasPrefix(id, ":") || strings.HasPrefix(id, "-") {
			continue
		}
		capability := strings.TrimSpace(cols[1])
		mountedRaw := strings.Trim(strings.TrimSpace(cols[2]), "` ")
		filesRaw := strings.Trim(strings.TrimSpace(cols[3]), "` ")
		anchor := "-"
		if len(cols) >= 5 {
			anchor = strings.Trim(strings.TrimSpace(cols[4]), "` ")
		}

		mounted := splitCSV(mountedRaw)
		codeFiles := splitCSV(filesRaw)
		missing := []string{}
		estTokens := 0
		for _, rel := range codeFiles {
			full := filepath.Join(repoRoot, filepath.FromSlash(rel))
			info, err := os.Stat(full)
			if err != nil {
				missing = append(missing, rel)
				continue
			}
			if !info.IsDir() {
				estTokens += int(info.Size()) / 4
			}
		}

		savings := 0
		if totalRepoTokens > 0 && estTokens < totalRepoTokens {
			savings = int(float64(totalRepoTokens-estTokens) / float64(totalRepoTokens) * 100.0)
			if savings < 0 {
				savings = 0
			}
			if savings > 99 {
				savings = 99
			}
		}

		chunks = append(chunks, BuffChunk{
			ID:             id,
			Capability:     capability,
			MountedIn:      mounted,
			CodeFiles:      codeFiles,
			MissingFiles:   missing,
			SpecAnchor:     anchor,
			EstTokens:      estTokens,
			RepoTokens:     totalRepoTokens,
			SavingsPercent: savings,
		})
	}
	return chunks
}

func scanLatDir(latDir, repoRoot string) []LatNode {
	nodes := []LatNode{}
	reLink := regexp.MustCompile(`\[\[([^\]]+)\]\]`)
	_ = filepath.WalkDir(latDir, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.IsDir() {
			if strings.HasPrefix(d.Name(), ".") {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(strings.ToLower(d.Name()), ".md") {
			return nil
		}
		raw, err := os.ReadFile(path)
		if err != nil {
			return nil
		}
		txt := string(raw)
		title := strings.TrimSuffix(d.Name(), filepath.Ext(d.Name()))
		summary := ""
		for _, line := range strings.Split(txt, "\n") {
			t := strings.TrimSpace(line)
			if strings.HasPrefix(t, "# ") && title == strings.TrimSuffix(d.Name(), filepath.Ext(d.Name())) {
				title = strings.TrimSpace(strings.TrimPrefix(t, "# "))
			} else if summary == "" && t != "" && !strings.HasPrefix(t, "#") && !strings.HasPrefix(t, "-") {
				summary = t
			}
		}
		linkMatches := reLink.FindAllStringSubmatch(txt, -1)
		seen := make(map[string]bool)
		links := []string{}
		for _, m := range linkMatches {
			l := strings.TrimSpace(m[1])
			if l != "" && !seen[l] {
				seen[l] = true
				links = append(links, l)
			}
		}
		rel, _ := filepath.Rel(repoRoot, path)
		nodes = append(nodes, LatNode{
			Name:          strings.TrimSuffix(d.Name(), filepath.Ext(d.Name())),
			RelPath:       filepath.ToSlash(rel),
			Title:         title,
			Links:         links,
			Summary:       summary,
			TokenEstimate: len(txt) / 4,
		})
		return nil
	})
	sort.Slice(nodes, func(i, j int) bool { return nodes[i].RelPath < nodes[j].RelPath })
	return nodes
}

func (s *Service) runDeterministicDoctor(d *BuffWorkspaceDetail) []BuffDoctorFinding {
	findings := []BuffDoctorFinding{}
	if !d.HasBuff {
		findings = append(findings, BuffDoctorFinding{
			Severity: "warning",
			Category: "state",
			Message:  "Repository has no .buff/ map yet. Click 'Initialize Buff Map' to enable low-token chunk tracking.",
		})
	} else {
		if len(d.Chunks) == 0 {
			findings = append(findings, BuffDoctorFinding{
				Severity:   "warning",
				Category:   "chunk",
				Message:    ".buff/map.md has no mapped S## capability chunks.",
				TargetPath: ".buff/map.md",
			})
		}
		for _, c := range d.Chunks {
			for _, miss := range c.MissingFiles {
				findings = append(findings, BuffDoctorFinding{
					Severity:   "error",
					Category:   "chunk",
					Message:    fmt.Sprintf("Chunk %s references missing file: %s", c.ID, miss),
					TargetPath: miss,
				})
			}
		}
		if len(d.SafetyFloor) == 0 {
			findings = append(findings, BuffDoctorFinding{
				Severity:   "warning",
				Category:   "state",
				Message:    ".buff/state.md is missing Safety Floor invariants.",
				TargetPath: ".buff/state.md",
			})
		}
	}

	// Verify global ~/.buff/ profile
	bh := s.buffHome()
	if !fileExists(filepath.Join(bh, "coding-style.md")) {
		findings = append(findings, BuffDoctorFinding{
			Severity:   "info",
			Category:   "profile",
			Message:    "Global ~/.buff/coding-style.md not found.",
			TargetPath: filepath.Join(bh, "coding-style.md"),
		})
	}
	if !fileExists(filepath.Join(bh, "coding-habits.md")) {
		findings = append(findings, BuffDoctorFinding{
			Severity:   "info",
			Category:   "profile",
			Message:    "Global ~/.buff/coding-habits.md not found.",
			TargetPath: filepath.Join(bh, "coding-habits.md"),
		})
	}

	// Verify lat.md file-target links
	for _, node := range d.LatNodes {
		for _, link := range node.Links {
			targetPart := strings.Split(link, "#")[0]
			if strings.Contains(targetPart, "/") || strings.Contains(targetPart, ".") {
				full := filepath.Join(d.RepoPath, filepath.FromSlash(targetPart))
				if !fileExists(full) && !dirExists(full) {
					findings = append(findings, BuffDoctorFinding{
						Severity:   "error",
						Category:   "lat",
						Message:    fmt.Sprintf("%s links to missing code target [[%s]]", node.RelPath, link),
						TargetPath: node.RelPath,
					})
				}
			}
		}
	}

	if len(findings) == 0 {
		findings = append(findings, BuffDoctorFinding{
			Severity: "info",
			Category: "state",
			Message:  "All Buff chunks, invariants, and lat.md links verified clean (0 tokens spent).",
		})
	}
	return findings
}

func measureRepoFootprint(repoRoot string) (int, int, int) {
	skipDirs := map[string]bool{
		".git": true, "node_modules": true, "dist": true, "build": true,
		"target": true, ".venv": true, "__pycache__": true, ".jj": true,
		".svelte-kit": true, "backups": true, ".cache": true,
	}
	codeExts := map[string]bool{
		".go": true, ".ts": true, ".tsx": true, ".js": true, ".jsx": true,
		".py": true, ".rs": true, ".svelte": true, ".css": true, ".html": true,
		".md": true, ".json": true, ".yaml": true, ".yml": true, ".toml": true,
	}
	files := 0
	tokens := 0
	latAnchors := 0

	_ = filepath.WalkDir(repoRoot, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.IsDir() {
			if skipDirs[d.Name()] {
				return filepath.SkipDir
			}
			return nil
		}
		name := d.Name()
		if name == "package-lock.json" || name == "go.sum" || name == "Cargo.lock" {
			return nil
		}
		ext := strings.ToLower(filepath.Ext(name))
		if !codeExts[ext] {
			return nil
		}
		info, err := d.Info()
		if err != nil || info.Size() > 512*1024 {
			return nil
		}
		files++
		tokens += int(info.Size()) / 4
		if ext == ".go" || ext == ".ts" || ext == ".tsx" || ext == ".py" || ext == ".rs" {
			if raw, err := os.ReadFile(path); err == nil && strings.Contains(string(raw), "@lat:") {
				latAnchors += strings.Count(string(raw), "@lat:")
			}
		}
		return nil
	})
	return files, tokens, latAnchors
}

func atomicWriteWithBackup(target, content, backupDir string) error {
	if err := os.MkdirAll(filepath.Dir(target), 0755); err != nil {
		return err
	}
	if fileExists(target) && backupDir != "" {
		_ = os.MkdirAll(backupDir, 0755)
		stamp := time.Now().Format("20060102-150405.000")
		bak := filepath.Join(backupDir, fmt.Sprintf("%s.%s.bak", filepath.Base(target), stamp))
		if old, err := os.ReadFile(target); err == nil {
			_ = os.WriteFile(bak, old, 0644)
		}
	}
	tmp := target + ".tmp"
	if err := os.WriteFile(tmp, []byte(content), 0644); err != nil {
		return err
	}
	if err := os.Rename(tmp, target); err != nil {
		if err2 := os.WriteFile(target, []byte(content), 0644); err2 != nil {
			return err2
		}
		_ = os.Remove(tmp)
	}
	return nil
}

func splitCSV(raw string) []string {
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		clean := strings.Trim(strings.TrimSpace(p), "` ")
		if clean != "" && clean != "-" {
			out = append(out, clean)
		}
	}
	return out
}

func dirExists(p string) bool {
	info, err := os.Stat(p)
	return err == nil && info.IsDir()
}

func fileExists(p string) bool {
	info, err := os.Stat(p)
	return err == nil && !info.IsDir()
}

func nonEmpty(v, fallback string) string {
	if strings.TrimSpace(v) == "" {
		return fallback
	}
	return v
}
