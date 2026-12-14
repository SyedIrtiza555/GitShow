package packages

import (
	"bufio"
	"bytes"
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"gitgraph/internal/procutil"
)

//go:embed defaults.json
var embeddedDefaults []byte

//go:embed catalog.json
var embeddedCatalog []byte

type Service struct {
	mu           sync.RWMutex
	actionMu     sync.Mutex
	actionCancel context.CancelFunc
	onChunk      func(string)
	dataDir      string
	catalog      *Catalog
	settings     *PackageSettings
	snapshot     *PackageSnapshot
}

func NewService(baseDataDir string) *Service {
	dataDir := filepath.Join(baseDataDir, "packages")
	_ = os.MkdirAll(dataDir, 0755)
	s := &Service{
		dataDir: dataDir,
	}
	s.initCatalog()
	s.initSettings()
	return s
}

func (s *Service) SetOutputListener(fn func(string)) {
	s.actionMu.Lock()
	s.onChunk = fn
	s.actionMu.Unlock()
}

func (s *Service) emitChunk(chunk string) {
	if chunk == "" {
		return
	}
	s.actionMu.Lock()
	fn := s.onChunk
	s.actionMu.Unlock()
	if fn != nil {
		fn(chunk)
	}
}

func (s *Service) GetState(rescan bool) (*PackageSnapshot, error) {
	if !rescan {
		s.mu.RLock()
		existing := s.snapshot
		s.mu.RUnlock()
		if existing != nil {
			return existing, nil
		}
	}
	s.mu.RLock()
	useCache := s.settings.CacheStartupScan && !rescan
	s.mu.RUnlock()
	return s.syncState(useCache), nil
}

func (s *Service) GetSettings() PackageSettings {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if s.settings == nil {
		return PackageSettings{}
	}
	return *s.settings
}

func (s *Service) IsDryRun() bool {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.settings != nil && s.settings.DryRunMode
}

func (s *Service) SaveSettings(next PackageSettings) (*PackageSnapshot, error) {
	if err := s.persistSettings(&next); err != nil {
		return nil, err
	}
	return s.syncState(true), nil
}

func (s *Service) ResetSettings() (*PackageSnapshot, error) {
	var defs PackageSettings
	_ = json.Unmarshal(embeddedDefaults, &defs)
	normalizeSettings(&defs)
	if err := s.persistSettings(&defs); err != nil {
		return nil, err
	}
	return s.syncState(true), nil
}

func (s *Service) RestoreBackup(backupName string) (*PackageSnapshot, error) {
	leaf := filepath.Base(strings.TrimSpace(backupName))
	if leaf == "" || leaf == "." {
		return nil, fmt.Errorf("invalid backup name")
	}
	bakPath := filepath.Join(s.dataDir, leaf)
	data, err := os.ReadFile(bakPath)
	if err != nil {
		return nil, err
	}
	var restored PackageSettings
	if err := json.Unmarshal(data, &restored); err != nil {
		return nil, err
	}
	if err := s.persistSettings(&restored); err != nil {
		return nil, err
	}
	return s.syncState(true), nil
}

func (s *Service) RefreshPath() (*PackageSnapshot, error) {
	reloadProcessPathFromRegistry()
	return s.syncState(false), nil
}

func (s *Service) CancelAction() bool {
	s.actionMu.Lock()
	cancel := s.actionCancel
	s.actionMu.Unlock()
	if cancel != nil {
		cancel()
		return true
	}
	return false
}

func (s *Service) RunDoctor() (*DoctorReport, error) {
	rawPath := os.Getenv("PATH")
	segments := strings.Split(rawPath, ";")

	seenDirs := make(map[string]bool)
	uniqueExistingDirs := []string{}
	deadDirs := []string{}
	dupDirs := []string{}
	totalDirs := 0

	for _, seg := range segments {
		trimmed := strings.TrimSpace(seg)
		if trimmed == "" {
			continue
		}
		totalDirs++
		cleaned := filepath.Clean(trimmed)
		norm := strings.ToLower(strings.TrimRight(cleaned, `\`))
		if seenDirs[norm] {
			dupDirs = append(dupDirs, cleaned)
			continue
		}
		seenDirs[norm] = true

		info, err := os.Stat(cleaned)
		if err != nil {
			if os.IsNotExist(err) {
				deadDirs = append(deadDirs, cleaned)
			}
			continue
		}
		if info.IsDir() {
			uniqueExistingDirs = append(uniqueExistingDirs, cleaned)
		}
	}

	home, _ := os.UserHomeDir()
	appData := os.Getenv("APPDATA")
	expectedBins := []struct {
		mgr string
		dir string
	}{
		{"cargo", filepath.Join(home, ".cargo", "bin")},
		{"go", filepath.Join(home, "go", "bin")},
		{"uv", filepath.Join(home, ".local", "bin")},
		{"bun", filepath.Join(home, ".bun", "bin")},
		{"dotnet", filepath.Join(home, ".dotnet", "tools")},
	}
	if appData != "" {
		expectedBins = append(expectedBins, struct {
			mgr string
			dir string
		}{"npm", filepath.Join(appData, "npm")})
	}

	missingBins := []MissingBinDir{}
	for _, eb := range expectedBins {
		cleaned := filepath.Clean(eb.dir)
		norm := strings.ToLower(strings.TrimRight(cleaned, `\`))
		if seenDirs[norm] {
			continue
		}
		entries, err := os.ReadDir(cleaned)
		if err != nil {
			continue
		}
		toolCount := 0
		for _, e := range entries {
			if e.IsDir() {
				continue
			}
			ext := strings.ToLower(filepath.Ext(e.Name()))
			if ext == ".exe" || ext == ".cmd" || ext == ".bat" {
				toolCount++
			}
		}
		if toolCount > 0 {
			missingBins = append(missingBins, MissingBinDir{
				Manager:      eb.mgr,
				ExpectedPath: cleaned,
				ToolCount:    toolCount,
			})
		}
	}

	probes := []string{
		"python", "pip", "node", "npm", "pnpm", "bun", "uv",
		"go", "gcc", "clang", "rustc", "cargo", "java", "dotnet",
		"git", "gh", "rg", "fd", "ffmpeg",
	}
	exts := []string{".exe", ".cmd", ".bat"}
	shadowed := []ShadowedBinary{}

	for _, bin := range probes {
		hits := []string{}
		seenFiles := make(map[string]bool)
		for _, dir := range uniqueExistingDirs {
			for _, ext := range exts {
				cand := filepath.Join(dir, bin+ext)
				info, err := os.Stat(cand)
				if err == nil && !info.IsDir() {
					normFile := strings.ToLower(filepath.Clean(cand))
					if !seenFiles[normFile] {
						seenFiles[normFile] = true
						hits = append(hits, cand)
					}
					break
				}
			}
		}
		if len(hits) > 1 {
			shadowed = append(shadowed, ShadowedBinary{
				Binary:     bin,
				ActivePath: hits[0],
				Shadowed:   hits[1:],
			})
		}
	}

	return &DoctorReport{
		CheckedAt:      time.Now().Format("15:04:05"),
		TotalPathDirs:  totalDirs,
		DeadPathDirs:   deadDirs,
		DuplicateDirs:  dupDirs,
		MissingBinDirs: missingBins,
		ShadowedBins:   shadowed,
	}, nil
}

func (s *Service) RunAction(req ActionRequest) (*ActionResult, error) {
	act := strings.ToLower(strings.TrimSpace(req.Action))
	mgr := strings.ToLower(strings.TrimSpace(req.Manager))
	id := strings.TrimSpace(req.Id)
	name := strings.TrimSpace(req.Name)
	if name == "" {
		name = id
	}

	cmdName, args, displayCmd, err := s.resolveActionCommand(act, mgr, id, req.Location)
	if err != nil {
		return &ActionResult{
			Ok:      false,
			Outcome: "Unsupported",
			Command: "",
			Output:  err.Error(),
		}, nil
	}

	s.mu.RLock()
	isDryRun := s.settings.DryRunMode
	autoPath := s.settings.AutoRefreshPath
	s.mu.RUnlock()

	if isDryRun {
		simOut := fmt.Sprintf("$ %s\n\nDry-run simulation active. No files or packages were modified.", displayCmd)
		s.emitChunk(simOut + "\n")
		s.appendHistory(fmt.Sprintf("DRY-RUN: [%s] %s (%s)", act, name, displayCmd))
		snap := s.syncState(true)
		return &ActionResult{
			Ok:      true,
			Outcome: "Simulated",
			Command: displayCmd,
			Output:  simOut,
			State:   snap,
		}, nil
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	s.actionMu.Lock()
	s.actionCancel = cancel
	s.actionMu.Unlock()
	defer func() {
		cancel()
		s.actionMu.Lock()
		s.actionCancel = nil
		s.actionMu.Unlock()
	}()

	s.emitChunk(fmt.Sprintf("$ %s\n", displayCmd))
	outStr, runErr := runStreamingCmd(ctx, s.emitChunk, cmdName, args...)
	if autoPath {
		reloadProcessPathFromRegistry()
	}

	if errors.Is(ctx.Err(), context.Canceled) {
		s.appendHistory(fmt.Sprintf("CANCELLED [%s] %s (%s via %s)", act, name, id, mgr))
		snap := s.syncState(true)
		if strings.TrimSpace(outStr) == "" {
			outStr = "Process cancelled by user."
		} else {
			outStr += "\n[Cancelled by user]"
		}
		return &ActionResult{
			Ok:      false,
			Outcome: "Cancelled",
			Command: displayCmd,
			Output:  outStr,
			State:   snap,
		}, nil
	}

	if runErr != nil {
		s.appendHistory(fmt.Sprintf("FAILED [%s] %s (%s via %s): %v", act, name, id, mgr, runErr))
		snap := s.syncState(true)
		if strings.TrimSpace(outStr) == "" {
			outStr = runErr.Error()
		}
		return &ActionResult{
			Ok:      false,
			Outcome: "Failed",
			Command: displayCmd,
			Output:  outStr,
			State:   snap,
		}, nil
	}

	s.appendHistory(fmt.Sprintf("[%s] %s (%s via %s)", act, name, id, mgr))
	snap := s.syncState(false)
	if strings.TrimSpace(outStr) == "" {
		outStr = "Completed successfully."
	}
	return &ActionResult{
		Ok:      true,
		Outcome: "Completed",
		Command: displayCmd,
		Output:  outStr,
		State:   snap,
	}, nil
}

func (s *Service) SearchPackages(query string, manager string) ([]PackageItem, error) {
	q := strings.ToLower(strings.TrimSpace(query))
	mgr := strings.ToLower(strings.TrimSpace(manager))
	if mgr == "" {
		mgr = "winget"
	}

	s.mu.RLock()
	var installed []PackageItem
	if s.snapshot != nil {
		installed = s.snapshot.Packages
	}
	s.mu.RUnlock()

	instMap := make(map[string]bool)
	for _, p := range installed {
		instMap[strings.ToLower(p.Id)] = true
		instMap[strings.ToLower(p.Name)] = true
	}

	results := []PackageItem{}

	for _, c := range s.catalog.DiscoveryCatalog {
		if mgr != "all" && strings.ToLower(c.Manager) != mgr {
			continue
		}
		if q == "" ||
			strings.Contains(strings.ToLower(c.Name), q) ||
			strings.Contains(strings.ToLower(c.Id), q) ||
			strings.Contains(strings.ToLower(c.Summary), q) {
			isInst := instMap[strings.ToLower(c.Id)] || instMap[strings.ToLower(c.Name)]
			if !isInst && c.CheckBin != "" {
				if _, err := exec.LookPath(c.CheckBin); err == nil {
					isInst = true
				}
			}
			results = append(results, PackageItem{
				Name:      c.Name,
				Id:        c.Id,
				Version:   "curated",
				Manager:   c.Manager,
				Scope:     c.Scope,
				Category:  c.Category,
				Summary:   c.Summary,
				Installed: isInst,
			})
		}
	}

	if len(q) < 2 {
		return results, nil
	}

	addUnique := func(item PackageItem) bool {
		for _, r := range results {
			if strings.EqualFold(r.Id, item.Id) && strings.EqualFold(r.Manager, item.Manager) {
				return false
			}
		}
		item.Installed = instMap[strings.ToLower(item.Id)] || instMap[strings.ToLower(item.Name)]
		results = append(results, item)
		return true
	}

	switch mgr {
	case "winget":
		out := runCmdTimeout(15*time.Second, "winget", "search", q, "--accept-source-agreements", "--disable-interactivity")
		lines := normalizeTerminalLines(out)
		startIdx := -1
		for i, line := range lines {
			if strings.HasPrefix(strings.TrimSpace(line), "---") {
				startIdx = i + 1
				break
			}
		}
		if startIdx >= 0 && startIdx < len(lines) {
			added := 0
			colSplit := regexp.MustCompile(`\s{2,}`)
			for _, line := range lines[startIdx:] {
				trimmed := strings.TrimRight(line, "\r ")
				fields := colSplit.Split(trimmed, -1)
				if len(fields) >= 2 {
					name := strings.TrimSpace(fields[0])
					id := strings.TrimSpace(fields[1])
					ver := "-"
					if len(fields) >= 3 {
						ver = cleanVersion(fields[2])
					}
					if addUnique(PackageItem{
						Name:     name,
						Id:       id,
						Version:  ver,
						Manager:  "winget",
						Scope:    "Machine",
						Category: resolveCategory(name, id, "winget"),
					}) {
						added++
						if added >= 30 {
							break
						}
					}
				}
			}
		}
	case "npm":
		out := runCmdTimeout(8*time.Second, "npm", "search", q, "--json")
		var npmItems []struct {
			Name        string `json:"name"`
			Version     string `json:"version"`
			Description string `json:"description"`
		}
		if err := json.Unmarshal([]byte(out), &npmItems); err == nil {
			for i, item := range npmItems {
				if i >= 25 {
					break
				}
				addUnique(PackageItem{
					Name:     item.Name,
					Id:       item.Name,
					Version:  item.Version,
					Manager:  "npm",
					Scope:    "User",
					Category: resolveCategory(item.Name, item.Name, "npm"),
					Summary:  item.Description,
				})
			}
		}
	case "cargo":
		out := runCmdTimeout(8*time.Second, "cargo", "search", q, "--limit", "20")
		re := regexp.MustCompile(`^([A-Za-z0-9_-]+)\s*=\s*"([^"]+)"(?:\s*#\s*(.*))?`)
		for _, line := range strings.Split(out, "\n") {
			if m := re.FindStringSubmatch(strings.TrimSpace(line)); len(m) >= 3 {
				summary := ""
				if len(m) >= 4 {
					summary = strings.TrimSpace(m[3])
				}
				addUnique(PackageItem{
					Name:     m[1],
					Id:       m[1],
					Version:  m[2],
					Manager:  "cargo",
					Scope:    "User",
					Category: "Rust Crate",
					Summary:  summary,
				})
			}
		}
	case "choco":
		out := runCmdTimeout(8*time.Second, "choco", "search", q, "--limit-output")
		for i, line := range strings.Split(out, "\n") {
			if i >= 25 {
				break
			}
			parts := strings.Split(strings.TrimSpace(line), "|")
			if len(parts) >= 2 {
				addUnique(PackageItem{
					Name:     parts[0],
					Id:       parts[0],
					Version:  parts[1],
					Manager:  "choco",
					Scope:    "Machine",
					Category: resolveCategory(parts[0], parts[0], "choco"),
				})
			}
		}
	}

	return results, nil
}

func (s *Service) initCatalog() {
	cat := &Catalog{}
	_ = json.Unmarshal(embeddedCatalog, cat)
	s.catalog = cat
}

func normalizeSettings(settings *PackageSettings) {
	if settings.EnabledProviders == nil {
		settings.EnabledProviders = make(map[string]bool)
	}
	if settings.PinnedPackages == nil {
		settings.PinnedPackages = []string{}
	}
	if settings.HiddenPackages == nil {
		settings.HiddenPackages = []string{}
	}
	if settings.MaxBackups <= 0 {
		settings.MaxBackups = 5
	}
	if settings.WingetMaxItems <= 0 {
		settings.WingetMaxItems = 120
	}
}

func (s *Service) initSettings() {
	settings := &PackageSettings{}
	_ = json.Unmarshal(embeddedDefaults, settings)

	userSettingsPath := filepath.Join(s.dataDir, "settings.json")
	if userData, err := os.ReadFile(userSettingsPath); err == nil && len(userData) > 0 {
		_ = json.Unmarshal(userData, settings)
	}
	normalizeSettings(settings)
	s.settings = settings
}

func (s *Service) persistSettings(next *PackageSettings) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	normalizeSettings(next)

	userSettingsPath := filepath.Join(s.dataDir, "settings.json")
	if _, err := os.Stat(userSettingsPath); err == nil {
		ts := time.Now().Format("20060102_150405.000")
		backupPath := filepath.Join(s.dataDir, fmt.Sprintf("settings.%s.bak.json", ts))
		if oldBytes, err := os.ReadFile(userSettingsPath); err == nil {
			_ = os.WriteFile(backupPath, oldBytes, 0644)
		}
		s.pruneBackupsLocked(next.MaxBackups)
	}

	data, err := json.MarshalIndent(next, "", "  ")
	if err != nil {
		return err
	}
	tmpPath := userSettingsPath + ".tmp"
	if err := os.WriteFile(tmpPath, data, 0644); err != nil {
		return err
	}
	if err := os.Rename(tmpPath, userSettingsPath); err != nil {
		_ = os.WriteFile(userSettingsPath, data, 0644)
	}
	s.settings = next
	return nil
}

func (s *Service) listBackupsLocked() []BackupEntry {
	entries := []BackupEntry{}
	matches, _ := filepath.Glob(filepath.Join(s.dataDir, "settings.*.bak.json"))
	for _, m := range matches {
		if info, err := os.Stat(m); err == nil {
			entries = append(entries, BackupEntry{
				Name:      filepath.Base(m),
				SizeBytes: info.Size(),
				Timestamp: info.ModTime().Format("2006-01-02 15:04:05"),
			})
		}
	}
	sort.Slice(entries, func(i, j int) bool {
		return entries[i].Name > entries[j].Name
	})
	return entries
}

func (s *Service) pruneBackupsLocked(max int) {
	if max <= 0 {
		max = 5
	}
	backups := s.listBackupsLocked()
	if len(backups) > max {
		for _, b := range backups[max:] {
			_ = os.Remove(filepath.Join(s.dataDir, b.Name))
		}
	}
}

func (s *Service) syncState(useCache bool) *PackageSnapshot {
	s.mu.Lock()
	defer s.mu.Unlock()

	var cachedPackages []PackageItem
	cachePath := filepath.Join(s.dataDir, "cache.json")
	if useCache {
		if raw, err := os.ReadFile(cachePath); err == nil {
			var cacheData struct {
				Packages []PackageItem `json:"packages"`
			}
			if err := json.Unmarshal(raw, &cacheData); err == nil && len(cacheData.Packages) > 0 {
				cachedPackages = cacheData.Packages
			}
		}
	}

	managers := s.scanManagersLocked()
	var packages []PackageItem
	if len(cachedPackages) > 0 {
		packages = cachedPackages
	} else {
		packages = s.scanAllPackagesLocked(managers)
		cacheData := map[string]any{
			"savedAt":  time.Now().Format("2006-01-02 15:04:05"),
			"count":    len(packages),
			"packages": packages,
		}
		if raw, err := json.MarshalIndent(cacheData, "", "  "); err == nil {
			_ = os.WriteFile(cachePath, raw, 0644)
		}
	}

	discovery := s.buildDiscoveryLocked(packages)
	history := s.readHistoryLocked(50)
	backups := s.listBackupsLocked()

	snap := &PackageSnapshot{
		GeneratedAt: time.Now().Format("2006-01-02 15:04:05"),
		DataDir:     s.dataDir,
		Settings:    s.settings,
		Managers:    managers,
		Packages:    packages,
		Discovery:   discovery,
		History:     history,
		Backups:     backups,
	}
	s.snapshot = snap
	return snap
}

func (s *Service) readHistoryLocked(limit int) []string {
	histFile := filepath.Join(s.dataDir, "history.log")
	raw, err := os.ReadFile(histFile)
	if err != nil {
		return []string{}
	}
	lines := strings.Split(strings.TrimSpace(string(raw)), "\n")
	out := []string{}
	for i := len(lines) - 1; i >= 0 && len(out) < limit; i-- {
		if trimmed := strings.TrimSpace(lines[i]); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}

func (s *Service) appendHistory(entry string) {
	s.mu.RLock()
	enabled := s.settings.LogActionHistory
	s.mu.RUnlock()
	if !enabled {
		return
	}
	histFile := filepath.Join(s.dataDir, "history.log")
	if f, err := os.OpenFile(histFile, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0644); err == nil {
		defer f.Close()
		_, _ = f.WriteString(fmt.Sprintf("[%s] %s\n", time.Now().Format("2006-01-02 15:04:05"), entry))
	}
}

func (s *Service) scanManagersLocked() []ManagerInfo {
	var (
		mu   sync.Mutex
		wg   sync.WaitGroup
		list []ManagerInfo
	)

	for _, p := range s.catalog.Providers {
		id := p.Id
		enabled := true
		if val, exists := s.settings.EnabledProviders[id]; exists {
			enabled = val
		}

		if id == "system" {
			list = append(list, ManagerInfo{
				Id:         "system",
				Name:       p.Name,
				Available:  true,
				Enabled:    enabled,
				Version:    "native",
				Scope:      "Machine/User",
				BinaryPath: "System PATH Scanner",
			})
			continue
		}

		binPath, err := exec.LookPath(p.Binary)
		if err != nil {
			list = append(list, ManagerInfo{
				Id:         id,
				Name:       p.Name,
				Available:  false,
				Enabled:    enabled,
				Version:    "-",
				Scope:      p.DefaultScope,
				BinaryPath: "",
			})
			continue
		}

		wg.Add(1)
		go func(prov CatalogProvider, path string, isEn bool) {
			defer wg.Done()
			var out string
			if prov.Id == "go" {
				out = runCmdTimeout(1200*time.Millisecond, "go", "version")
			} else {
				out = runCmdTimeout(1200*time.Millisecond, prov.Binary, "--version")
			}
			ver := cleanVersion(out)
			mu.Lock()
			list = append(list, ManagerInfo{
				Id:         prov.Id,
				Name:       prov.Name,
				Available:  true,
				Enabled:    isEn,
				Version:    ver,
				Scope:      prov.DefaultScope,
				BinaryPath: path,
			})
			mu.Unlock()
		}(p, binPath, enabled)
	}

	wg.Wait()
	sort.Slice(list, func(i, j int) bool { return list[i].Id < list[j].Id })
	return list
}

func (s *Service) scanAllPackagesLocked(managers []ManagerInfo) []PackageItem {
	mgrMap := make(map[string]ManagerInfo, len(managers))
	for _, m := range managers {
		mgrMap[m.Id] = m
	}

	var (
		mu      sync.Mutex
		wg      sync.WaitGroup
		results []PackageItem
	)

	addItems := func(items []PackageItem) {
		if len(items) == 0 {
			return
		}
		mu.Lock()
		results = append(results, items...)
		mu.Unlock()
	}

	if m, ok := mgrMap["system"]; ok && m.Enabled {
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanSystemCorePackages()) }()
	}
	if m, ok := mgrMap["winget"]; ok && m.Available && m.Enabled && s.settings.ScanWingetApps {
		maxItems := s.settings.WingetMaxItems
		hideRedist := s.settings.HideSystemRedistributables
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanWingetPackages(maxItems, hideRedist)) }()
	}
	if m, ok := mgrMap["choco"]; ok && m.Available && m.Enabled {
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanChocoPackages()) }()
	}
	if m, ok := mgrMap["npm"]; ok && m.Available && m.Enabled {
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanNpmPackages()) }()
	}
	if m, ok := mgrMap["pnpm"]; ok && m.Available && m.Enabled {
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanPnpmPackages()) }()
	}
	if m, ok := mgrMap["bun"]; ok && m.Available && m.Enabled {
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanBunPackages()) }()
	}
	if m, ok := mgrMap["uv"]; ok && m.Available && m.Enabled {
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanUvPackages()) }()
	}
	if m, ok := mgrMap["pip"]; ok && m.Available && m.Enabled {
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanPipPackages()) }()
	}
	if m, ok := mgrMap["cargo"]; ok && m.Available && m.Enabled {
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanCargoPackages()) }()
	}
	if m, ok := mgrMap["go"]; ok && m.Available && m.Enabled {
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanGoPackages()) }()
	}
	if m, ok := mgrMap["dotnet"]; ok && m.Available && m.Enabled {
		wg.Add(1)
		go func() { defer wg.Done(); addItems(scanDotnetPackages()) }()
	}

	wg.Wait()

	seen := make(map[string]bool)
	final := []PackageItem{}
	for _, p := range results {
		key := fmt.Sprintf("%s|%s|%s", strings.ToLower(p.Name), strings.ToLower(p.Manager), strings.ToLower(p.Scope))
		if !seen[key] {
			seen[key] = true
			final = append(final, p)
		}
	}

	sort.Slice(final, func(i, j int) bool {
		return strings.ToLower(final[i].Name) < strings.ToLower(final[j].Name)
	})
	return final
}

func scanSystemCorePackages() []PackageItem {
	probes := []string{
		"go", "gcc", "g++", "clang", "cmake", "make", "ninja",
		"node", "npm", "pnpm", "yarn", "bun", "deno",
		"python", "pip", "uv",
		"rustc", "cargo", "rustup",
		"java", "javac", "dotnet", "flutter", "dart",
		"docker", "git", "gh", "lazygit", "adb", "firebase",
		"claude", "gemini", "ollama",
		"winget", "choco", "scoop",
		"rg", "fd", "fzf", "jq", "bat", "zoxide", "nvim", "ffmpeg", "7z", "pwsh",
	}

	var (
		mu    sync.Mutex
		wg    sync.WaitGroup
		items []PackageItem
	)
	sem := make(chan struct{}, 8)

	for _, bin := range probes {
		binPath, err := exec.LookPath(bin)
		if err != nil {
			continue
		}
		wg.Add(1)
		go func(bName, bPath string) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()

			var verOut string
			switch bName {
			case "go":
				verOut = runCmdTimeout(1000*time.Millisecond, "go", "version")
			case "java", "javac":
				verOut = runCmdTimeout(1000*time.Millisecond, bName, "-version")
			case "7z":
				verOut = runCmdTimeout(1000*time.Millisecond, "7z")
			case "ffmpeg":
				verOut = runCmdTimeout(1000*time.Millisecond, "ffmpeg", "-version")
			default:
				verOut = runCmdTimeout(1000*time.Millisecond, bName, "--version")
			}

			mu.Lock()
			items = append(items, PackageItem{
				Name:     bName,
				Id:       bName,
				Version:  cleanVersion(verOut),
				Manager:  "system",
				Scope:    resolveScope(bPath, "Machine"),
				Category: resolveCategory(bName, bName, "system"),
				Location: bPath,
			})
			mu.Unlock()
		}(bin, binPath)
	}
	wg.Wait()
	return items
}

func normalizeTerminalLines(raw string) []string {
	raw = strings.ReplaceAll(raw, "\r\n", "\n")
	rawLines := strings.Split(raw, "\n")
	out := make([]string, 0, len(rawLines))
	for _, l := range rawLines {
		if idx := strings.LastIndex(l, "\r"); idx >= 0 {
			l = l[idx+1:]
		}
		out = append(out, l)
	}
	return out
}

func scanWingetPackages(maxItems int, hideRedist bool) []PackageItem {
	if maxItems <= 0 {
		maxItems = 120
	}
	out := runCmdTimeout(25*time.Second, "winget", "list", "--accept-source-agreements", "--disable-interactivity")
	lines := normalizeTerminalLines(out)
	var items []PackageItem

	startIdx := -1
	headerLine := ""
	for i, line := range lines {
		if strings.HasPrefix(strings.TrimSpace(line), "---") {
			startIdx = i + 1
			if i > 0 {
				headerLine = lines[i-1]
			}
			break
		}
	}
	if startIdx < 0 || startIdx >= len(lines) {
		return items
	}

	idIdx := strings.Index(headerLine, "Id")
	verIdx := strings.Index(headerLine, "Version")
	availIdx := strings.Index(headerLine, "Available")
	srcIdx := strings.Index(headerLine, "Source")

	redistRegex := regexp.MustCompile(`(?i)(vcredist|vc\+\+|visual c\+\+.*redistributable|edgewebview2|microsoft\.ui\.xaml|windowsappruntime|directx|dotnet\.desktopruntime|dotnet\.aspnetcore|arp\\machine|msix\\)`)
	colSplit := regexp.MustCompile(`\s{2,}`)

	for _, line := range lines[startIdx:] {
		trimmed := strings.TrimRight(line, " ")
		if len(trimmed) < 10 {
			continue
		}

		var name, id, ver, availVer string
		if idIdx > 0 && verIdx > idIdx && len(line) >= verIdx {
			name = strings.TrimSpace(line[:idIdx])
			id = strings.TrimSpace(line[idIdx:verIdx])
			endVer := len(line)
			if availIdx > verIdx && len(line) >= availIdx {
				endVer = availIdx
			} else if srcIdx > verIdx && len(line) >= srcIdx {
				endVer = srcIdx
			}
			ver = cleanVersion(strings.TrimSpace(line[verIdx:endVer]))

			if availIdx > verIdx && len(line) > availIdx {
				endAvail := len(line)
				if srcIdx > availIdx && len(line) >= srcIdx {
					endAvail = srcIdx
				}
				rawAvail := strings.TrimSpace(line[availIdx:endAvail])
				if rawAvail != "" {
					cleanedAvail := cleanVersion(rawAvail)
					if cleanedAvail != "-" && cleanedAvail != "" && cleanedAvail != ver {
						availVer = cleanedAvail
					}
				}
			}
		} else {
			fields := colSplit.Split(trimmed, -1)
			if len(fields) < 3 {
				continue
			}
			name = strings.TrimSpace(fields[0])
			id = strings.TrimSpace(fields[1])
			ver = cleanVersion(strings.TrimSpace(fields[2]))
			if len(fields) >= 5 {
				cleanedAvail := cleanVersion(strings.TrimSpace(fields[3]))
				if cleanedAvail != "-" && cleanedAvail != ver {
					availVer = cleanedAvail
				}
			}
		}

		if name == "" || id == "" {
			continue
		}
		if hideRedist && (redistRegex.MatchString(name) || redistRegex.MatchString(id)) {
			continue
		}
		items = append(items, PackageItem{
			Name:             name,
			Id:               id,
			Version:          ver,
			AvailableVersion: availVer,
			Manager:          "winget",
			Scope:            "Machine",
			Category:         resolveCategory(name, id, "winget"),
		})
		if len(items) >= maxItems {
			break
		}
	}
	return items
}

func scanChocoPackages() []PackageItem {
	out := runCmdTimeout(6*time.Second, "choco", "list", "--local-only")
	var items []PackageItem
	for _, line := range strings.Split(out, "\n") {
		trimmed := strings.TrimSpace(line)
		if strings.HasSuffix(trimmed, "packages installed.") || trimmed == "" {
			continue
		}
		parts := strings.Fields(trimmed)
		if len(parts) >= 2 {
			items = append(items, PackageItem{
				Name:     parts[0],
				Id:       parts[0],
				Version:  cleanVersion(parts[1]),
				Manager:  "choco",
				Scope:    "Machine",
				Category: resolveCategory(parts[0], parts[0], "choco"),
			})
		}
	}
	if len(items) > 0 {
		outdatedRaw := runCmdTimeout(6*time.Second, "choco", "outdated", "--limit-output")
		availMap := make(map[string]string)
		for _, line := range strings.Split(outdatedRaw, "\n") {
			parts := strings.Split(strings.TrimSpace(line), "|")
			if len(parts) >= 3 && parts[2] != "" {
				availMap[strings.ToLower(parts[0])] = cleanVersion(parts[2])
			}
		}
		for i := range items {
			if av, ok := availMap[strings.ToLower(items[i].Id)]; ok && av != "-" && av != items[i].Version {
				items[i].AvailableVersion = av
			}
		}
	}
	return items
}

func scanNpmPackages() []PackageItem {
	out := runCmdTimeout(5*time.Second, "npm", "ls", "-g", "--depth=0", "--json")
	var data struct {
		Dependencies map[string]struct {
			Version string `json:"version"`
		} `json:"dependencies"`
	}
	_ = json.Unmarshal([]byte(out), &data)
	var items []PackageItem
	for name, dep := range data.Dependencies {
		if name == "npm" || name == "corepack" {
			continue
		}
		items = append(items, PackageItem{
			Name:     name,
			Id:       name,
			Version:  dep.Version,
			Manager:  "npm",
			Scope:    "User",
			Category: resolveCategory(name, name, "npm"),
		})
	}
	if len(items) > 0 {
		outdatedRaw := runCmdTimeout(6*time.Second, "npm", "outdated", "-g", "--json")
		var outdatedMap map[string]struct {
			Latest string `json:"latest"`
		}
		if err := json.Unmarshal([]byte(outdatedRaw), &outdatedMap); err == nil {
			for i := range items {
				if entry, ok := outdatedMap[items[i].Id]; ok && entry.Latest != "" && entry.Latest != items[i].Version {
					items[i].AvailableVersion = entry.Latest
				}
			}
		}
	}
	return items
}

func scanPnpmPackages() []PackageItem {
	out := runCmdTimeout(5*time.Second, "pnpm", "ls", "-g", "--depth=0", "--json")
	var data []struct {
		Path         string `json:"path"`
		Dependencies map[string]struct {
			Version string `json:"version"`
		} `json:"dependencies"`
	}
	_ = json.Unmarshal([]byte(out), &data)
	var items []PackageItem
	for _, entry := range data {
		for name, dep := range entry.Dependencies {
			items = append(items, PackageItem{
				Name:     name,
				Id:       name,
				Version:  dep.Version,
				Manager:  "pnpm",
				Scope:    resolveScope(entry.Path, "User"),
				Category: resolveCategory(name, name, "pnpm"),
				Location: entry.Path,
			})
		}
	}
	return items
}

func scanBunPackages() []PackageItem {
	home, _ := os.UserHomeDir()
	pkgPath := filepath.Join(home, ".bun", "install", "global", "package.json")
	data, err := os.ReadFile(pkgPath)
	if err != nil {
		return nil
	}
	var parsed struct {
		Dependencies map[string]string `json:"dependencies"`
	}
	_ = json.Unmarshal(data, &parsed)
	var items []PackageItem
	for name, ver := range parsed.Dependencies {
		items = append(items, PackageItem{
			Name:     name,
			Id:       name,
			Version:  strings.TrimLeft(ver, "^~"),
			Manager:  "bun",
			Scope:    "User",
			Category: resolveCategory(name, name, "bun"),
			Location: filepath.Dir(pkgPath),
		})
	}
	return items
}

func scanUvPackages() []PackageItem {
	out := runCmdTimeout(4*time.Second, "uv", "tool", "list")
	re := regexp.MustCompile(`^([A-Za-z0-9._-]+)\s+v?([0-9][^\s]*)`)
	var items []PackageItem
	for _, line := range strings.Split(out, "\n") {
		if m := re.FindStringSubmatch(strings.TrimSpace(line)); len(m) >= 3 {
			items = append(items, PackageItem{
				Name:     m[1],
				Id:       m[1],
				Version:  m[2],
				Manager:  "uv",
				Scope:    "User",
				Category: resolveCategory(m[1], m[1], "uv"),
			})
		}
	}
	return items
}

func scanPipPackages() []PackageItem {
	out := runCmdTimeout(4*time.Second, "pip", "list", "--user", "--format=json")
	var data []struct {
		Name    string `json:"name"`
		Version string `json:"version"`
	}
	_ = json.Unmarshal([]byte(out), &data)
	var items []PackageItem
	for _, p := range data {
		items = append(items, PackageItem{
			Name:     p.Name,
			Id:       p.Name,
			Version:  p.Version,
			Manager:  "pip",
			Scope:    "User",
			Category: resolveCategory(p.Name, p.Name, "pip"),
		})
	}
	if len(items) > 0 {
		outdatedRaw := runCmdTimeout(6*time.Second, "pip", "list", "--user", "--outdated", "--format=json")
		var outdatedList []struct {
			Name          string `json:"name"`
			LatestVersion string `json:"latest_version"`
		}
		if err := json.Unmarshal([]byte(outdatedRaw), &outdatedList); err == nil {
			availMap := make(map[string]string)
			for _, o := range outdatedList {
				availMap[strings.ToLower(o.Name)] = o.LatestVersion
			}
			for i := range items {
				if av, ok := availMap[strings.ToLower(items[i].Id)]; ok && av != "" && av != items[i].Version {
					items[i].AvailableVersion = av
				}
			}
		}
	}
	return items
}

func scanCargoPackages() []PackageItem {
	out := runCmdTimeout(4*time.Second, "cargo", "install", "--list")
	re := regexp.MustCompile(`^([A-Za-z0-9_-]+)\s+v([0-9][^\s:]*)`)
	home, _ := os.UserHomeDir()
	cargoBin := filepath.Join(home, ".cargo", "bin")
	var items []PackageItem
	for _, line := range strings.Split(out, "\n") {
		if m := re.FindStringSubmatch(strings.TrimSpace(line)); len(m) >= 3 {
			items = append(items, PackageItem{
				Name:     m[1],
				Id:       m[1],
				Version:  m[2],
				Manager:  "cargo",
				Scope:    "User",
				Category: resolveCategory(m[1], m[1], "cargo"),
				Location: cargoBin,
			})
		}
	}
	return items
}

func scanGoPackages() []PackageItem {
	home, _ := os.UserHomeDir()
	binDir := filepath.Join(home, "go", "bin")
	if gopath := strings.TrimSpace(runCmdTimeout(1000*time.Millisecond, "go", "env", "GOPATH")); gopath != "" {
		binDir = filepath.Join(gopath, "bin")
	}
	entries, err := os.ReadDir(binDir)
	if err != nil {
		return nil
	}
	var items []PackageItem
	for _, e := range entries {
		if !e.IsDir() && strings.HasSuffix(strings.ToLower(e.Name()), ".exe") {
			name := strings.TrimSuffix(e.Name(), filepath.Ext(e.Name()))
			items = append(items, PackageItem{
				Name:     name,
				Id:       name,
				Version:  "installed",
				Manager:  "go",
				Scope:    "User",
				Category: resolveCategory(name, name, "go"),
				Location: filepath.Join(binDir, e.Name()),
			})
		}
	}
	return items
}

func scanDotnetPackages() []PackageItem {
	out := runCmdTimeout(4*time.Second, "dotnet", "tool", "list", "-g")
	var items []PackageItem
	start := false
	for _, line := range strings.Split(out, "\n") {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "---") {
			start = true
			continue
		}
		if !start {
			continue
		}
		fields := strings.Fields(trimmed)
		if len(fields) >= 2 {
			items = append(items, PackageItem{
				Name:     fields[0],
				Id:       fields[0],
				Version:  fields[1],
				Manager:  "dotnet",
				Scope:    "User",
				Category: resolveCategory(fields[0], fields[0], "dotnet"),
			})
		}
	}
	return items
}

func (s *Service) buildDiscoveryLocked(installed []PackageItem) []PackageItem {
	instMap := make(map[string]bool)
	for _, p := range installed {
		instMap[strings.ToLower(p.Name)] = true
		instMap[strings.ToLower(p.Id)] = true
	}

	items := []PackageItem{}
	for _, c := range s.catalog.DiscoveryCatalog {
		isInst := instMap[strings.ToLower(c.Name)] || instMap[strings.ToLower(c.Id)]
		if !isInst && c.CheckBin != "" {
			if _, err := exec.LookPath(c.CheckBin); err == nil {
				isInst = true
			}
		}
		items = append(items, PackageItem{
			Name:      c.Name,
			Id:        c.Id,
			Version:   "-",
			Manager:   c.Manager,
			Scope:     c.Scope,
			Category:  c.Category,
			Summary:   c.Summary,
			Installed: isInst,
		})
	}
	return items
}

func (s *Service) resolveActionCommand(action, manager, id, location string) (string, []string, string, error) {
	if manager == "system" {
		for _, c := range s.catalog.DiscoveryCatalog {
			if strings.EqualFold(c.Name, id) || strings.EqualFold(c.Id, id) || strings.EqualFold(c.CheckBin, id) {
				manager = strings.ToLower(c.Manager)
				id = c.Id
				break
			}
		}
	}

	switch manager {
	case "winget":
		switch action {
		case "install":
			return "winget", []string{"install", "--id", id, "-e", "--accept-source-agreements", "--accept-package-agreements"}, fmt.Sprintf(`winget install --id "%s" -e --accept-source-agreements --accept-package-agreements`, id), nil
		case "remove":
			return "winget", []string{"uninstall", "--id", id, "-e"}, fmt.Sprintf(`winget uninstall --id "%s" -e`, id), nil
		case "update":
			return "winget", []string{"upgrade", "--id", id, "-e", "--accept-source-agreements", "--accept-package-agreements"}, fmt.Sprintf(`winget upgrade --id "%s" -e --accept-source-agreements --accept-package-agreements`, id), nil
		}
	case "choco":
		switch action {
		case "install":
			return "choco", []string{"install", id, "-y"}, fmt.Sprintf("choco install %s -y", id), nil
		case "remove":
			return "choco", []string{"uninstall", id, "-y"}, fmt.Sprintf("choco uninstall %s -y", id), nil
		case "update":
			return "choco", []string{"upgrade", id, "-y"}, fmt.Sprintf("choco upgrade %s -y", id), nil
		}
	case "npm":
		switch action {
		case "install":
			return "npm", []string{"install", "-g", id}, fmt.Sprintf("npm install -g %s", id), nil
		case "remove":
			return "npm", []string{"uninstall", "-g", id}, fmt.Sprintf("npm uninstall -g %s", id), nil
		case "update":
			return "npm", []string{"update", "-g", id}, fmt.Sprintf("npm update -g %s", id), nil
		}
	case "pnpm":
		switch action {
		case "install":
			return "pnpm", []string{"add", "-g", id}, fmt.Sprintf("pnpm add -g %s", id), nil
		case "remove":
			return "pnpm", []string{"remove", "-g", id}, fmt.Sprintf("pnpm remove -g %s", id), nil
		case "update":
			return "pnpm", []string{"update", "-g", id}, fmt.Sprintf("pnpm update -g %s", id), nil
		}
	case "bun":
		switch action {
		case "install":
			return "bun", []string{"add", "-g", id}, fmt.Sprintf("bun add -g %s", id), nil
		case "remove":
			return "bun", []string{"remove", "-g", id}, fmt.Sprintf("bun remove -g %s", id), nil
		case "update":
			return "bun", []string{"update", "-g", id}, fmt.Sprintf("bun update -g %s", id), nil
		}
	case "uv":
		switch action {
		case "install":
			return "uv", []string{"tool", "install", id}, fmt.Sprintf("uv tool install %s", id), nil
		case "remove":
			return "uv", []string{"tool", "uninstall", id}, fmt.Sprintf("uv tool uninstall %s", id), nil
		case "update":
			return "uv", []string{"tool", "upgrade", id}, fmt.Sprintf("uv tool upgrade %s", id), nil
		}
	case "pip":
		switch action {
		case "install":
			return "pip", []string{"install", "--user", id}, fmt.Sprintf("pip install --user %s", id), nil
		case "remove":
			return "pip", []string{"uninstall", "-y", id}, fmt.Sprintf("pip uninstall -y %s", id), nil
		case "update":
			return "pip", []string{"install", "--user", "--upgrade", id}, fmt.Sprintf("pip install --user --upgrade %s", id), nil
		}
	case "cargo":
		switch action {
		case "install":
			return "cargo", []string{"install", id}, fmt.Sprintf("cargo install %s", id), nil
		case "remove":
			return "cargo", []string{"uninstall", id}, fmt.Sprintf("cargo uninstall %s", id), nil
		case "update":
			return "cargo", []string{"install", id, "--force"}, fmt.Sprintf("cargo install %s --force", id), nil
		}
	case "go":
		switch action {
		case "install", "update":
			pkgSpec := id
			if !strings.Contains(pkgSpec, "@") {
				pkgSpec += "@latest"
			}
			return "go", []string{"install", pkgSpec}, fmt.Sprintf("go install %s", pkgSpec), nil
		case "remove":
			target := location
			if target == "" {
				home, _ := os.UserHomeDir()
				target = filepath.Join(home, "go", "bin", id+".exe")
			}
			return "cmd", []string{"/c", "del", "/f", "/q", target}, fmt.Sprintf(`del /f /q "%s"`, target), nil
		}
	case "dotnet":
		switch action {
		case "install":
			return "dotnet", []string{"tool", "install", "-g", id}, fmt.Sprintf("dotnet tool install -g %s", id), nil
		case "remove":
			return "dotnet", []string{"tool", "uninstall", "-g", id}, fmt.Sprintf("dotnet tool uninstall -g %s", id), nil
		case "update":
			return "dotnet", []string{"tool", "update", "-g", id}, fmt.Sprintf("dotnet tool update -g %s", id), nil
		}
	}
	return "", nil, "", fmt.Errorf("standalone binary '%s' is managed by its OS installer or winget", id)
}

func reloadProcessPathFromRegistry() {
	queryRegPath := func(key string) string {
		out := runCmdTimeout(1500*time.Millisecond, "reg", "query", key, "/v", "Path")
		for _, line := range strings.Split(out, "\n") {
			idx := strings.Index(line, "REG_")
			if idx >= 0 {
				rest := line[idx:]
				parts := strings.Fields(rest)
				if len(parts) >= 2 {
					valIdx := strings.Index(rest, parts[0]) + len(parts[0])
					return strings.TrimSpace(rest[valIdx:])
				}
			}
		}
		return ""
	}
	mPath := queryRegPath(`HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment`)
	uPath := queryRegPath(`HKCU\Environment`)
	combined := []string{}
	seen := make(map[string]bool)
	for _, src := range []string{mPath, uPath, os.Getenv("PATH")} {
		for _, seg := range strings.Split(src, ";") {
			trimmed := strings.TrimSpace(seg)
			if trimmed == "" {
				continue
			}
			norm := strings.ToLower(strings.TrimRight(trimmed, `\`))
			if !seen[norm] {
				seen[norm] = true
				combined = append(combined, trimmed)
			}
		}
	}
	if len(combined) > 0 {
		_ = os.Setenv("PATH", strings.Join(combined, ";"))
	}
}

func resolveScope(filePath string, defaultScope string) string {
	if filePath == "" {
		return defaultScope
	}
	lower := strings.ToLower(filePath)
	home, _ := os.UserHomeDir()
	if home != "" && strings.HasPrefix(lower, strings.ToLower(home)) {
		return "User"
	}
	if strings.HasPrefix(lower, `c:\program files`) ||
		strings.HasPrefix(lower, `c:\programdata`) ||
		strings.HasPrefix(lower, `c:\windows`) ||
		strings.HasPrefix(lower, `c:\mingw`) ||
		strings.HasPrefix(lower, `c:\tools`) {
		return "Machine"
	}
	return defaultScope
}

func resolveCategory(name, id, manager string) string {
	token := strings.ToLower(name + " " + id)
	matchAny := func(re string) bool {
		m, _ := regexp.MatchString(re, token)
		return m
	}
	if matchAny(`\b(claude|gemini|ollama|aider|codex|openai|anthropic|llm)\b`) {
		return "AI CLI"
	}
	if matchAny(`\b(gcc|g\+\+|mingw|winlibs|clang|llvm|cmake|make|ninja|msbuild|msvc|nasm)\b`) {
		return "Compiler/Build"
	}
	if matchAny(`\b(golang|go\b|nodejs|node\b|python|rustc|rustup|adoptium|jdk|openjdk|java\b|javac|dotnet|flutter|dart|bun\b|deno)\b`) {
		if manager == "system" || manager == "winget" || manager == "choco" {
			return "Runtime/SDK"
		}
	}
	if matchAny(`\b(npm|pnpm|yarn|pip\b|uv\b|cargo\b|winget|choco|chocolatey|scoop)\b`) {
		return "Package Mgr"
	}
	if matchAny(`\b(docker|kubectl|helm|terraform|firebase|vercel|wrangler|netlify|supabase|aws|gcloud|adb|platform-tools)\b`) {
		return "Cloud/DevOps"
	}
	if matchAny(`\b(git\b|github\.cli|\bgh\b|lazygit|pwsh|powershell|fzf|zoxide|starship|wezterm|alacritty)\b`) {
		return "Shell/Git"
	}
	if matchAny(`\b(ripgrep|\brg\b|\bfd\b|\bjq\b|\bbat\b|neovim|nvim|ffmpeg|yt-dlp|httpie|tokei|hyperfine)\b`) {
		return "CLI Tool"
	}
	switch manager {
	case "npm", "pnpm", "bun":
		return "JS/TS CLI"
	case "uv":
		return "Python CLI"
	case "pip":
		return "Python Pkg"
	case "cargo":
		return "Rust Crate"
	case "go":
		return "Go Binary"
	case "dotnet":
		return ".NET Tool"
	case "choco", "winget":
		return "System/App"
	default:
		return "CLI Tool"
	}
}

func cleanVersion(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "-"
	}
	firstLine := strings.Split(trimmed, "\n")[0]
	re := regexp.MustCompile(`v?(\d+\.\d+(?:\.\d+)*(?:-[A-Za-z0-9._]+)?)`)
	if m := re.FindStringSubmatch(firstLine); len(m) > 1 {
		return m[1]
	}
	if len(firstLine) > 18 {
		return firstLine[:18]
	}
	return firstLine
}

func runCmdTimeout(timeout time.Duration, name string, args ...string) string {
	out, _ := runCmdWithStatus(timeout, name, args...)
	return out
}

func runCmdWithStatus(timeout time.Duration, name string, args ...string) (string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()

	var cmd *exec.Cmd
	lower := strings.ToLower(name)
	if strings.HasSuffix(lower, ".cmd") || strings.HasSuffix(lower, ".bat") || name == "npm" || name == "pnpm" {
		fullArgs := append([]string{"/c", name}, args...)
		cmd = exec.CommandContext(ctx, "cmd.exe", fullArgs...)
	} else {
		cmd = exec.CommandContext(ctx, name, args...)
	}
	cmd.Stdin = strings.NewReader("")
	procutil.HideConsoleWindow(cmd)

	var out bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &out

	if err := cmd.Start(); err != nil {
		return "", err
	}

	done := make(chan error, 1)
	go func() { done <- cmd.Wait() }()

	select {
	case <-ctx.Done():
		if cmd.Process != nil {
			_ = cmd.Process.Kill()
		}
		return out.String(), fmt.Errorf("command timed out after %s", timeout)
	case err := <-done:
		return out.String(), err
	}
}

func splitCRLFOrLF(data []byte, atEOF bool) (advance int, token []byte, err error) {
	if atEOF && len(data) == 0 {
		return 0, nil, nil
	}
	for i, b := range data {
		if b == '\n' {
			return i + 1, data[:i+1], nil
		}
		if b == '\r' {
			if i+1 < len(data) && data[i+1] == '\n' {
				return i + 2, data[:i+2], nil
			}
			if !atEOF && i+1 == len(data) {
				return 0, nil, nil
			}
			return i + 1, append(data[:i:i], '\n'), nil
		}
	}
	if atEOF {
		return len(data), data, nil
	}
	return 0, nil, nil
}

func killProcessTree(pid int) {
	if pid <= 0 {
		return
	}
	killer := exec.Command("taskkill", "/PID", strconv.Itoa(pid), "/T", "/F")
	procutil.HideConsoleWindow(killer)
	_ = killer.Run()
}

func runStreamingCmd(ctx context.Context, onChunk func(string), name string, args ...string) (string, error) {
	var cmd *exec.Cmd
	lower := strings.ToLower(name)
	if strings.HasSuffix(lower, ".cmd") || strings.HasSuffix(lower, ".bat") || name == "npm" || name == "pnpm" {
		fullArgs := append([]string{"/c", name}, args...)
		cmd = exec.Command("cmd.exe", fullArgs...)
	} else {
		cmd = exec.Command(name, args...)
	}
	cmd.Stdin = strings.NewReader("")
	procutil.HideConsoleWindow(cmd)

	pr, pw := io.Pipe()
	cmd.Stdout = pw
	cmd.Stderr = pw

	if err := cmd.Start(); err != nil {
		_ = pw.Close()
		_ = pr.Close()
		return "", err
	}

	var (
		outBuf   bytes.Buffer
		outMu    sync.Mutex
		readerWG sync.WaitGroup
	)
	readerWG.Add(1)
	go func() {
		defer readerWG.Done()
		scanner := bufio.NewScanner(pr)
		scanner.Buffer(make([]byte, 4096), 256*1024)
		scanner.Split(splitCRLFOrLF)
		for scanner.Scan() {
			chunk := scanner.Text()
			outMu.Lock()
			outBuf.WriteString(chunk)
			outMu.Unlock()
			if onChunk != nil {
				onChunk(chunk)
			}
		}
	}()

	waitCh := make(chan error, 1)
	go func() {
		err := cmd.Wait()
		_ = pw.Close()
		waitCh <- err
	}()

	var finalErr error
	select {
	case <-ctx.Done():
		if cmd.Process != nil {
			killProcessTree(cmd.Process.Pid)
		}
		_ = pw.Close()
		<-waitCh
		finalErr = ctx.Err()
	case err := <-waitCh:
		finalErr = err
	}

	readerWG.Wait()
	_ = pr.Close()
	outMu.Lock()
	res := outBuf.String()
	outMu.Unlock()
	return res, finalErr
}
