package store

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"gitgraph/internal/models"
)

const maxRecentRepos = 10

type diskSettings struct {
	RecentRepositories   []string `json:"recentRepositories"`
	CommitDepthLimit     *int     `json:"commitDepthLimit"`
	LastOpenedRepository string   `json:"lastOpenedRepository"`
	ThemeMode            string   `json:"themeMode"`
	DefaultGraphMode     string   `json:"defaultGraphMode"`
	AnimationsEnabled    *bool    `json:"animationsEnabled"`
}

type LocalStore struct {
	DataDirectory    string
	SettingsFilePath string
}

func NewLocalStore(overrideDir string) *LocalStore {
	dir := strings.TrimSpace(overrideDir)
	if dir == "" {
		dir = strings.TrimSpace(os.Getenv("GITGRAPH_DATA_DIR"))
	}
	if dir == "" {
		localAppData := strings.TrimSpace(os.Getenv("LOCALAPPDATA"))
		if localAppData != "" {
			dir = filepath.Join(localAppData, "GitGraphV4")
		} else if cfg, err := os.UserConfigDir(); err == nil && cfg != "" {
			dir = filepath.Join(cfg, "GitGraphV4")
		} else {
			dir = filepath.Join(os.TempDir(), "GitGraphV4")
		}
	}

	return &LocalStore{
		DataDirectory:    dir,
		SettingsFilePath: filepath.Join(dir, "settings.json"),
	}
}

func defaultSettings() models.AppSettings {
	return models.AppSettings{
		RecentRepositories:   []string{},
		CommitDepthLimit:     50,
		LastOpenedRepository: "",
		ThemeMode:            "light",
		DefaultGraphMode:     "swimlane",
		AnimationsEnabled:    true,
	}
}

func (s *LocalStore) Load() models.AppSettings {
	raw, err := os.ReadFile(s.SettingsFilePath)
	if err != nil {
		return defaultSettings()
	}

	var parsed diskSettings
	if err := json.Unmarshal(raw, &parsed); err != nil {
		s.backupCorruptFile()
		return defaultSettings()
	}

	depth := 50
	if parsed.CommitDepthLimit != nil {
		d := *parsed.CommitDepthLimit
		if d == 15 || d == 30 || d == 50 || d == 100 || d == 0 {
			depth = d
		}
	}

	theme := "light"
	if parsed.ThemeMode == "dark" || parsed.ThemeMode == "light" {
		theme = parsed.ThemeMode
	}

	graphMode := "swimlane"
	if parsed.DefaultGraphMode == "compact" || parsed.DefaultGraphMode == "swimlane" {
		graphMode = parsed.DefaultGraphMode
	}

	deduped := make([]string, 0, len(parsed.RecentRepositories))
	seen := make(map[string]struct{}, len(parsed.RecentRepositories))
	for _, p := range parsed.RecentRepositories {
		clean := strings.TrimSpace(p)
		if clean == "" {
			continue
		}
		key := strings.ToLower(clean)
		if _, ok := seen[key]; ok {
			continue
		}
		seen[key] = struct{}{}
		deduped = append(deduped, clean)
		if len(deduped) >= maxRecentRepos {
			break
		}
	}

	animations := true
	if parsed.AnimationsEnabled != nil {
		animations = *parsed.AnimationsEnabled
	}

	return models.AppSettings{
		RecentRepositories:   deduped,
		CommitDepthLimit:     depth,
		LastOpenedRepository: strings.TrimSpace(parsed.LastOpenedRepository),
		ThemeMode:            theme,
		DefaultGraphMode:     graphMode,
		AnimationsEnabled:    animations,
	}
}

func (s *LocalStore) Save(settings models.AppSettings) {
	if err := os.MkdirAll(s.DataDirectory, 0o755); err != nil {
		return
	}

	recent := settings.RecentRepositories
	if recent == nil {
		recent = []string{}
	}
	depth := settings.CommitDepthLimit
	theme := settings.ThemeMode
	if theme != "dark" && theme != "light" {
		theme = "light"
	}
	graphMode := settings.DefaultGraphMode
	if graphMode != "compact" && graphMode != "swimlane" {
		graphMode = "swimlane"
	}

	anim := settings.AnimationsEnabled
	out := diskSettings{
		RecentRepositories:   recent,
		CommitDepthLimit:     &depth,
		LastOpenedRepository: settings.LastOpenedRepository,
		ThemeMode:            theme,
		DefaultGraphMode:     graphMode,
		AnimationsEnabled:    &anim,
	}

	payload, err := json.MarshalIndent(out, "", "  ")
	if err != nil {
		return
	}

	var rnd [8]byte
	_, _ = rand.Read(rnd[:])
	tmpPath := filepath.Join(s.DataDirectory, fmt.Sprintf("settings.%s.tmp", hex.EncodeToString(rnd[:])))
	if err := os.WriteFile(tmpPath, payload, 0o644); err != nil {
		return
	}
	if err := os.Rename(tmpPath, s.SettingsFilePath); err != nil {
		_ = os.Remove(tmpPath)
	}
}

func (s *LocalStore) RecordOpenedRepository(repoPath string, current *models.AppSettings) models.AppSettings {
	var settings models.AppSettings
	if current != nil {
		settings = *current
	} else {
		settings = s.Load()
	}

	abs, err := filepath.Abs(repoPath)
	if err != nil {
		abs = repoPath
	}
	abs = strings.TrimRight(abs, `/\`)

	filtered := make([]string, 0, maxRecentRepos)
	filtered = append(filtered, abs)
	for _, existing := range settings.RecentRepositories {
		if strings.EqualFold(existing, abs) {
			continue
		}
		filtered = append(filtered, existing)
		if len(filtered) >= maxRecentRepos {
			break
		}
	}

	settings.RecentRepositories = filtered
	settings.LastOpenedRepository = abs
	s.Save(settings)
	return settings
}

func (s *LocalStore) RemoveRecentRepository(repoPath string) models.AppSettings {
	settings := s.Load()
	filtered := make([]string, 0, len(settings.RecentRepositories))
	for _, existing := range settings.RecentRepositories {
		if !strings.EqualFold(existing, repoPath) {
			filtered = append(filtered, existing)
		}
	}
	settings.RecentRepositories = filtered
	if strings.EqualFold(settings.LastOpenedRepository, repoPath) {
		if len(filtered) > 0 {
			settings.LastOpenedRepository = filtered[0]
		} else {
			settings.LastOpenedRepository = ""
		}
	}
	s.Save(settings)
	return settings
}

func (s *LocalStore) backupCorruptFile() {
	if _, err := os.Stat(s.SettingsFilePath); err != nil {
		return
	}
	stamp := time.Now().UTC().Format("20060102-150405")
	backupPath := filepath.Join(s.DataDirectory, fmt.Sprintf("settings.corrupt-%s.bak", stamp))
	_ = os.Rename(s.SettingsFilePath, backupPath)
}
