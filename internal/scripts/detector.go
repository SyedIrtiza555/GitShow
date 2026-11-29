package scripts

import (
	"encoding/json"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"

	"gitgraph/internal/models"
)

const maxDetectedScripts = 12

var makefileTargetRe = regexp.MustCompile(`(?m)^([a-zA-Z0-9_-]+)\s*:(?:[^=]|$)`)

type Detector struct{}

func NewDetector() *Detector {
	return &Detector{}
}

func categoryLabel(cat models.ScriptCategory) string {
	switch cat {
	case models.ScriptTest:
		return "TEST"
	case models.ScriptDevDebug:
		return "DEV"
	case models.ScriptBuild:
		return "BUILD"
	default:
		return "RUN"
	}
}

func categoryOrder(cat models.ScriptCategory) int {
	switch cat {
	case models.ScriptTest:
		return 0
	case models.ScriptDevDebug:
		return 1
	case models.ScriptBuild:
		return 2
	default:
		return 3
	}
}

func newScript(name string, cat models.ScriptCategory, sourceFile, exe string, args []string, display string) models.RepoScript {
	return models.RepoScript{
		Name:           name,
		Category:       cat,
		CategoryLabel:  categoryLabel(cat),
		SourceFile:     sourceFile,
		Executable:     exe,
		Arguments:      args,
		DisplayCommand: display,
	}
}

func (d *Detector) DetectScripts(repoPath string) []models.RepoScript {
	clean := strings.TrimSpace(repoPath)
	if info, err := os.Stat(clean); err != nil || !info.IsDir() {
		return []models.RepoScript{}
	}

	var results []models.RepoScript
	scanPackageJSON(clean, &results)
	scanGoMod(clean, &results)
	scanCargoToml(clean, &results)
	scanDotNetProjects(clean, &results)
	scanMakefile(clean, &results)
	scanShellScripts(clean, &results)

	deduped := make([]models.RepoScript, 0, len(results))
	seen := make(map[string]struct{}, len(results))
	for _, s := range results {
		key := strings.ToLower(s.DisplayCommand)
		if _, exists := seen[key]; exists {
			continue
		}
		seen[key] = struct{}{}
		deduped = append(deduped, s)
	}

	sort.SliceStable(deduped, func(i, j int) bool {
		ci, cj := categoryOrder(deduped[i].Category), categoryOrder(deduped[j].Category)
		if ci != cj {
			return ci < cj
		}
		return strings.ToLower(deduped[i].Name) < strings.ToLower(deduped[j].Name)
	})

	if len(deduped) > maxDetectedScripts {
		deduped = deduped[:maxDetectedScripts]
	}
	return deduped
}

func scanPackageJSON(root string, results *[]models.RepoScript) {
	pkgPath := filepath.Join(root, "package.json")
	raw, err := os.ReadFile(pkgPath)
	if err != nil {
		return
	}

	var parsed struct {
		Scripts map[string]string `json:"scripts"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil || len(parsed.Scripts) == 0 {
		return
	}

	runner := detectNodeRunner(root)
	keys := make([]string, 0, len(parsed.Scripts))
	for k := range parsed.Scripts {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	for _, scriptName := range keys {
		cat, ok := classifyScriptKey(scriptName)
		if !ok {
			continue
		}
		displayCmd := runner + " run " + scriptName
		if scriptName == "test" && runner == "npm" {
			displayCmd = "npm test"
		}

		if runtime.GOOS == "windows" {
			*results = append(*results, newScript(displayCmd, cat, "package.json", "cmd.exe", []string{"/c", displayCmd}, displayCmd))
		} else {
			args := []string{"run", scriptName}
			if scriptName == "test" && runner == "npm" {
				args = []string{"test"}
			}
			*results = append(*results, newScript(displayCmd, cat, "package.json", runner, args, displayCmd))
		}
	}
}

func detectNodeRunner(root string) string {
	switch {
	case fileExists(filepath.Join(root, "pnpm-lock.yaml")):
		return "pnpm"
	case fileExists(filepath.Join(root, "yarn.lock")):
		return "yarn"
	case fileExists(filepath.Join(root, "bun.lockb")) || fileExists(filepath.Join(root, "bun.lock")):
		return "bun"
	default:
		return "npm"
	}
}

func classifyScriptKey(name string) (models.ScriptCategory, bool) {
	lower := strings.ToLower(name)
	switch {
	case lower == "test" || lower == "check" || lower == "typecheck" || lower == "lint" || lower == "verify" ||
		strings.HasPrefix(lower, "test:") || strings.HasPrefix(lower, "test-"):
		return models.ScriptTest, true
	case lower == "dev" || lower == "start" || lower == "serve" || lower == "preview" || lower == "wails" || lower == "debug" ||
		strings.HasPrefix(lower, "dev:"):
		return models.ScriptDevDebug, true
	case lower == "build" || strings.HasPrefix(lower, "build:"):
		return models.ScriptBuild, true
	default:
		return "", false
	}
}

func scanGoMod(root string, results *[]models.RepoScript) {
	if !fileExists(filepath.Join(root, "go.mod")) {
		return
	}
	*results = append(*results,
		newScript("go test ./...", models.ScriptTest, "go.mod", "go", []string{"test", "./..."}, "go test ./..."),
		newScript("go build ./...", models.ScriptBuild, "go.mod", "go", []string{"build", "./..."}, "go build ./..."),
	)
}

func scanCargoToml(root string, results *[]models.RepoScript) {
	cargoToml := filepath.Join(root, "Cargo.toml")
	if fileExists(cargoToml) {
		*results = append(*results,
			newScript("cargo test", models.ScriptTest, "Cargo.toml", "cargo", []string{"test"}, "cargo test"),
			newScript("cargo check", models.ScriptBuild, "Cargo.toml", "cargo", []string{"check"}, "cargo check"),
		)
	}
}

func scanDotNetProjects(root string, results *[]models.RepoScript) {
	slnFiles, _ := filepath.Glob(filepath.Join(root, "*.sln"))
	topProj, _ := filepath.Glob(filepath.Join(root, "*.csproj"))
	if len(slnFiles) == 0 && len(topProj) == 0 {
		return
	}
	src := "solution"
	if len(slnFiles) > 0 {
		src = filepath.Base(slnFiles[0])
	} else if len(topProj) > 0 {
		src = filepath.Base(topProj[0])
	}
	*results = append(*results,
		newScript("dotnet test", models.ScriptTest, src, "dotnet", []string{"test"}, "dotnet test"),
		newScript("dotnet build", models.ScriptBuild, src, "dotnet", []string{"build"}, "dotnet build"),
	)
}

func scanMakefile(root string, results *[]models.RepoScript) {
	raw, err := os.ReadFile(filepath.Join(root, "Makefile"))
	if err != nil {
		return
	}
	for _, m := range makefileTargetRe.FindAllStringSubmatch(string(raw), -1) {
		if len(m) >= 2 {
			target := m[1]
			if cat, ok := classifyScriptKey(target); ok {
				*results = append(*results, newScript("make "+target, cat, "Makefile", "make", []string{target}, "make "+target))
			}
		}
	}
}

func scanShellScripts(root string, results *[]models.RepoScript) {
	var candidates []string
	for _, ext := range []string{"*.ps1", "*.cmd", "*.bat", "*.sh"} {
		top, _ := filepath.Glob(filepath.Join(root, ext))
		candidates = append(candidates, top...)
	}
	if len(candidates) > 6 {
		candidates = candidates[:6]
	}
	for _, file := range candidates {
		rel := filepath.Base(file)
		ext := strings.ToLower(filepath.Ext(file))
		base := strings.TrimSuffix(rel, filepath.Ext(rel))
		cat, ok := classifyScriptKey(base)
		if !ok {
			cat = models.ScriptUtility
		}
		switch ext {
		case ".ps1":
			*results = append(*results, newScript(rel, cat, rel, "powershell.exe", []string{"-NoProfile", "-ExecutionPolicy", "Bypass", "-File", rel}, "pwsh "+rel))
		case ".cmd", ".bat":
			*results = append(*results, newScript(rel, cat, rel, "cmd.exe", []string{"/c", rel}, rel))
		}
	}
}

func fileExists(path string) bool {
	info, err := os.Stat(path)
	return err == nil && !info.IsDir()
}
