package scripts

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"

	"gitgraph/internal/models"
)

const maxDetectedScripts = 18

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
	scanWails(clean, &results)
	scanPackageJSON(clean, "", &results)
	for _, sub := range []string{"frontend", "client", "web", "app", "ui"} {
		scanPackageJSON(filepath.Join(clean, sub), sub, &results)
	}
	scanGoMod(clean, &results)
	scanPython(clean, &results)
	scanCargoToml(clean, &results)
	scanDotNetProjects(clean, &results)
	scanLaunchJSON(clean, filepath.Join(".vscode", "launch.json"), &results)
	scanLaunchJSON(clean, filepath.Join(".claude", "launch.json"), &results)
	scanMakefile(clean, &results)
	scanShellScripts(clean, &results)

	deduped := make([]models.RepoScript, 0, len(results))
	seen := make(map[string]struct{}, len(results))
	for _, s := range results {
		key := normalizeCommandDedupeKey(s.DisplayCommand)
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

func normalizeCommandDedupeKey(cmd string) string {
	lower := strings.ToLower(strings.TrimSpace(cmd))
	lower = strings.ReplaceAll(lower, "npm test", "npm run test")
	return strings.Join(strings.Fields(lower), " ")
}

func scanWails(root string, results *[]models.RepoScript) {
	if !fileExists(filepath.Join(root, "wails.json")) {
		return
	}
	*results = append(*results,
		newScript("wails dev", models.ScriptDevDebug, "wails.json", "wails", []string{"dev"}, "wails dev"),
		newScript("wails build", models.ScriptBuild, "wails.json", "wails", []string{"build"}, "wails build"),
	)
}

func scanPackageJSON(pkgDir, relSubdir string, results *[]models.RepoScript) {
	pkgPath := filepath.Join(pkgDir, "package.json")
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

	runner := detectNodeRunner(pkgDir)
	keys := make([]string, 0, len(parsed.Scripts))
	for k := range parsed.Scripts {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	sourceLabel := "package.json"
	if relSubdir != "" {
		sourceLabel = relSubdir + "/package.json"
	}

	for _, scriptName := range keys {
		// Special Tauri CLI wrapper script (`"tauri": "tauri"`) -> expose `tauri dev`
		if strings.EqualFold(scriptName, "tauri") && strings.TrimSpace(parsed.Scripts[scriptName]) == "tauri" {
			if _, hasExplicit := parsed.Scripts["tauri:dev"]; !hasExplicit {
				displayCmd := formatNodeExecArgsCommand(runner, relSubdir, []string{"run", "tauri", "dev"})
				chipName := "tauri dev"
				if relSubdir != "" {
					chipName = relSubdir + ": tauri dev"
				}
				appendShellOrExecScript(results, chipName, models.ScriptDevDebug, sourceLabel, runner, buildUnixNodeRawArgs(runner, relSubdir, []string{"run", "tauri", "dev"}), displayCmd)
			}
			continue
		}

		cat, ok := classifyScriptKey(scriptName)
		if !ok {
			continue
		}
		displayCmd := formatNodeRunCommand(runner, relSubdir, scriptName)
		chipName := displayCmd
		if relSubdir != "" {
			chipName = fmt.Sprintf("%s: %s", relSubdir, scriptName)
		}

		appendShellOrExecScript(
			results,
			chipName,
			cat,
			sourceLabel,
			runner,
			buildUnixNodeArgs(runner, relSubdir, scriptName),
			displayCmd,
		)
	}
}

func appendShellOrExecScript(
	results *[]models.RepoScript,
	name string,
	cat models.ScriptCategory,
	source string,
	unixExe string,
	unixArgs []string,
	displayCmd string,
) {
	if runtime.GOOS == "windows" {
		*results = append(*results, newScript(name, cat, source, "cmd.exe", []string{"/c", displayCmd}, displayCmd))
	} else {
		*results = append(*results, newScript(name, cat, source, unixExe, unixArgs, displayCmd))
	}
}

func formatNodeRunCommand(runner, relSubdir, scriptName string) string {
	return formatNodeExecArgsCommand(runner, relSubdir, []string{"run", scriptName})
}

func formatNodeExecArgsCommand(runner, relSubdir string, runArgs []string) string {
	joined := strings.Join(runArgs, " ")
	if relSubdir == "" {
		return runner + " " + joined
	}
	switch runner {
	case "pnpm":
		return fmt.Sprintf("pnpm -C %s %s", relSubdir, joined)
	case "yarn":
		return fmt.Sprintf("yarn --cwd %s %s", relSubdir, joined)
	case "bun":
		return fmt.Sprintf("bun --cwd %s %s", relSubdir, joined)
	default:
		return fmt.Sprintf("npm --prefix %s %s", relSubdir, joined)
	}
}

func buildUnixNodeArgs(runner, relSubdir, scriptName string) []string {
	return buildUnixNodeRawArgs(runner, relSubdir, []string{"run", scriptName})
}

func buildUnixNodeRawArgs(runner, relSubdir string, runArgs []string) []string {
	if relSubdir == "" {
		return runArgs
	}
	switch runner {
	case "pnpm":
		return append([]string{"-C", relSubdir}, runArgs...)
	case "yarn":
		return append([]string{"--cwd", relSubdir}, runArgs...)
	case "bun":
		return append([]string{"--cwd", relSubdir}, runArgs...)
	default:
		return append([]string{"--prefix", relSubdir}, runArgs...)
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
	lower := strings.ToLower(strings.TrimSpace(name))
	switch {
	case lower == "test" || lower == "check" || lower == "typecheck" || lower == "lint" || lower == "verify" ||
		strings.HasPrefix(lower, "test:") || strings.HasPrefix(lower, "test-") || strings.HasSuffix(lower, ":test") ||
		strings.Contains(lower, "vitest") || strings.Contains(lower, "pytest") || strings.Contains(lower, "jest"):
		return models.ScriptTest, true
	case lower == "dev" || lower == "start" || lower == "serve" || lower == "preview" || lower == "wails" || lower == "debug" ||
		strings.HasPrefix(lower, "dev:") || strings.HasSuffix(lower, ":dev") || strings.Contains(lower, "tauri dev"):
		return models.ScriptDevDebug, true
	case lower == "build" || strings.HasPrefix(lower, "build:") || strings.HasSuffix(lower, ":build"):
		return models.ScriptBuild, true
	default:
		return "", false
	}
}

type parsedLaunchConfig struct {
	Name              string   `json:"name"`
	Type              string   `json:"type"`
	Request           string   `json:"request"`
	RuntimeExecutable string   `json:"runtimeExecutable"`
	RuntimeArgs       []string `json:"runtimeArgs"`
	Command           string   `json:"command"`
	Cwd               string   `json:"cwd"`
	Port              int      `json:"port"`
}

type parsedLaunchFile struct {
	Version        string               `json:"version"`
	Configurations []parsedLaunchConfig `json:"configurations"`
}

// scanLaunchJSON reads both VS Code (.vscode/launch.json v0.2.0) and Claude Preview (.claude/launch.json v0.0.1)
// configurations that declare runtimeExecutable + runtimeArgs or node-terminal commands.
func scanLaunchJSON(repoRoot, relLaunchPath string, results *[]models.RepoScript) {
	fullPath := filepath.Join(repoRoot, relLaunchPath)
	raw, err := os.ReadFile(fullPath)
	if err != nil {
		return
	}

	cleaned := stripJSONC(raw)
	var parsed parsedLaunchFile
	if err := json.Unmarshal(cleaned, &parsed); err != nil || len(parsed.Configurations) == 0 {
		return
	}

	sourceLabel := filepath.ToSlash(relLaunchPath)

	for _, cfg := range parsed.Configurations {
		if strings.EqualFold(cfg.Request, "attach") {
			continue
		}
		relSubdir, ok := sanitizeLaunchSubdir(cfg.Cwd)
		if !ok {
			continue
		}

		exe := strings.TrimSpace(cfg.RuntimeExecutable)
		if exe != "" && !strings.Contains(exe, "${") {
			if !isSafeLaunchTokens(exe, cfg.RuntimeArgs) {
				continue
			}
			cat := classifyLaunchCategory(cfg.Name, exe, cfg.RuntimeArgs, cfg.Port)
			displayCmd := buildLaunchDisplayCommand(exe, cfg.RuntimeArgs, relSubdir)
			chipName := strings.TrimSpace(cfg.Name)
			if chipName == "" {
				chipName = displayCmd
			}
			if cfg.Port > 0 && !strings.Contains(chipName, fmt.Sprintf("%d", cfg.Port)) {
				chipName = fmt.Sprintf("%s (:%d)", chipName, cfg.Port)
			}

			unixExe, unixArgs := buildLaunchUnixExec(exe, cfg.RuntimeArgs, relSubdir)
			appendShellOrExecScript(results, chipName, cat, sourceLabel, unixExe, unixArgs, displayCmd)
			continue
		}

		if strings.EqualFold(cfg.Type, "node-terminal") && strings.TrimSpace(cfg.Command) != "" {
			cmdText := strings.TrimSpace(cfg.Command)
			if strings.Contains(cmdText, "${") {
				continue
			}
			cat := classifyLaunchCategory(cfg.Name, cmdText, nil, cfg.Port)
			displayCmd := cmdText
			if relSubdir != "" {
				displayCmd = fmt.Sprintf("cd %s && %s", relSubdir, cmdText)
			}
			chipName := strings.TrimSpace(cfg.Name)
			if chipName == "" {
				chipName = cmdText
			}
			if runtime.GOOS == "windows" {
				*results = append(*results, newScript(chipName, cat, sourceLabel, "cmd.exe", []string{"/c", displayCmd}, displayCmd))
			} else {
				*results = append(*results, newScript(chipName, cat, sourceLabel, "sh", []string{"-c", displayCmd}, displayCmd))
			}
		}
	}
}

func sanitizeLaunchSubdir(rawCwd string) (string, bool) {
	trimmed := strings.TrimSpace(rawCwd)
	if trimmed == "" || trimmed == "." || trimmed == "${workspaceFolder}" || trimmed == "${workspaceRoot}" {
		return "", true
	}
	trimmed = strings.TrimPrefix(trimmed, "${workspaceFolder}")
	trimmed = strings.TrimPrefix(trimmed, "${workspaceRoot}")
	trimmed = strings.TrimLeft(filepath.ToSlash(trimmed), "./")
	if trimmed == "" {
		return "", true
	}
	if strings.Contains(trimmed, "..") || strings.Contains(trimmed, "${") || filepath.IsAbs(trimmed) {
		return "", false
	}
	return trimmed, true
}

func isSafeLaunchTokens(exe string, args []string) bool {
	for _, tok := range append([]string{exe}, args...) {
		if strings.Contains(tok, "${") || strings.ContainsAny(tok, "&|;`\n\r") {
			return false
		}
	}
	return true
}

func classifyLaunchCategory(name, exe string, args []string, port int) models.ScriptCategory {
	combined := strings.ToLower(name + " " + exe + " " + strings.Join(args, " "))
	if strings.Contains(combined, "test") || strings.Contains(combined, "vitest") || strings.Contains(combined, "pytest") || strings.Contains(combined, "jest") {
		return models.ScriptTest
	}
	if strings.Contains(combined, "build") {
		return models.ScriptBuild
	}
	if port > 0 || strings.Contains(combined, "dev") || strings.Contains(combined, "start") || strings.Contains(combined, "serve") {
		return models.ScriptDevDebug
	}
	return models.ScriptUtility
}

func buildLaunchDisplayCommand(exe string, args []string, relSubdir string) string {
	lowerExe := strings.ToLower(exe)
	if lowerExe == "npm" || lowerExe == "pnpm" || lowerExe == "yarn" || lowerExe == "bun" {
		return formatNodeExecArgsCommand(lowerExe, relSubdir, args)
	}
	joined := strings.TrimSpace(exe + " " + strings.Join(args, " "))
	if relSubdir == "" {
		return joined
	}
	return fmt.Sprintf("cd %s && %s", relSubdir, joined)
}

func buildLaunchUnixExec(exe string, args []string, relSubdir string) (string, []string) {
	lowerExe := strings.ToLower(exe)
	if lowerExe == "npm" || lowerExe == "pnpm" || lowerExe == "yarn" || lowerExe == "bun" {
		return lowerExe, buildUnixNodeRawArgs(lowerExe, relSubdir, args)
	}
	if relSubdir == "" {
		return exe, args
	}
	cmdStr := fmt.Sprintf("cd %s && %s %s", relSubdir, exe, strings.Join(args, " "))
	return "sh", []string{"-c", cmdStr}
}

// stripJSONC strips // line comments, /* */ block comments, and trailing commas while preserving string literals.
func stripJSONC(input []byte) []byte {
	out := make([]byte, 0, len(input))
	inString := false
	escaped := false

	for i := 0; i < len(input); i++ {
		c := input[i]
		if inString {
			out = append(out, c)
			if escaped {
				escaped = false
			} else if c == '\\' {
				escaped = true
			} else if c == '"' {
				inString = false
			}
			continue
		}

		if c == '"' {
			inString = true
			out = append(out, c)
			continue
		}

		// Line comment //
		if c == '/' && i+1 < len(input) && input[i+1] == '/' {
			i += 2
			for i < len(input) && input[i] != '\n' {
				i++
			}
			if i < len(input) {
				out = append(out, '\n')
			}
			continue
		}

		// Block comment /* ... */
		if c == '/' && i+1 < len(input) && input[i+1] == '*' {
			i += 2
			for i+1 < len(input) && !(input[i] == '*' && input[i+1] == '/') {
				i++
			}
			i++ // consume closing '/'
			continue
		}

		out = append(out, c)
	}

	// Remove trailing commas before ] or } outside strings
	cleaned := make([]byte, 0, len(out))
	inString = false
	escaped = false
	for i := 0; i < len(out); i++ {
		c := out[i]
		if inString {
			cleaned = append(cleaned, c)
			if escaped {
				escaped = false
			} else if c == '\\' {
				escaped = true
			} else if c == '"' {
				inString = false
			}
			continue
		}
		if c == '"' {
			inString = true
			cleaned = append(cleaned, c)
			continue
		}
		if c == ',' {
			j := i + 1
			for j < len(out) && (out[j] == ' ' || out[j] == '\t' || out[j] == '\r' || out[j] == '\n') {
				j++
			}
			if j < len(out) && (out[j] == '}' || out[j] == ']') {
				continue
			}
		}
		cleaned = append(cleaned, c)
	}

	return cleaned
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

func scanPython(root string, results *[]models.RepoScript) {
	hasPy := fileExists(filepath.Join(root, "pyproject.toml")) || fileExists(filepath.Join(root, "requirements.txt"))
	if fileExists(filepath.Join(root, "manage.py")) {
		*results = append(*results, newScript("manage.py runserver", models.ScriptDevDebug, "manage.py", "python", []string{"manage.py", "runserver"}, "python manage.py runserver"))
	}
	if hasPy {
		*results = append(*results, newScript("pytest", models.ScriptTest, "pyproject.toml", "python", []string{"-m", "pytest"}, "python -m pytest"))
	}
}

func scanCargoToml(root string, results *[]models.RepoScript) {
	if fileExists(filepath.Join(root, "Cargo.toml")) {
		*results = append(*results,
			newScript("cargo test", models.ScriptTest, "Cargo.toml", "cargo", []string{"test"}, "cargo test"),
			newScript("cargo check", models.ScriptBuild, "Cargo.toml", "cargo", []string{"check"}, "cargo check"),
		)
		return
	}
	if fileExists(filepath.Join(root, "src-tauri", "Cargo.toml")) {
		manifest := "src-tauri/Cargo.toml"
		*results = append(*results,
			newScript(
				"tauri: cargo test",
				models.ScriptTest,
				manifest,
				"cargo",
				[]string{"test", "--manifest-path", manifest},
				"cargo test --manifest-path "+manifest,
			),
			newScript(
				"tauri: cargo check",
				models.ScriptBuild,
				manifest,
				"cargo",
				[]string{"check", "--manifest-path", manifest},
				"cargo check --manifest-path "+manifest,
			),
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
