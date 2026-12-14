package osopen

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

// VSCodeBootstrapReport summarizes what EnsureVSCodeWorkspace detected and wrote.
type VSCodeBootstrapReport struct {
	DetectedStacks []string `json:"detectedStacks"`
	CreatedFiles   []string `json:"createdFiles"`
	ExistingFiles  []string `json:"existingFiles"`
}

type vscodeTaskGroup struct {
	Kind      string `json:"kind"`
	IsDefault bool   `json:"isDefault,omitempty"`
}

type vscodeTaskOptions struct {
	Cwd string `json:"cwd,omitempty"`
}

type vscodeTask struct {
	Label          string             `json:"label"`
	Type           string             `json:"type"`
	Command        string             `json:"command"`
	IsBackground   bool               `json:"isBackground,omitempty"`
	Options        *vscodeTaskOptions `json:"options,omitempty"`
	Group          any                `json:"group,omitempty"`
	ProblemMatcher []string           `json:"problemMatcher"`
}

type vscodeTasksFile struct {
	Version string       `json:"version"`
	Tasks   []vscodeTask `json:"tasks"`
}

type vscodeLaunchFile struct {
	Version        string           `json:"version"`
	Configurations []map[string]any `json:"configurations"`
}

type vscodeExtensionsFile struct {
	Recommendations []string `json:"recommendations"`
}

var nestedWebDirs = []string{"frontend", "client", "web", "app", "ui"}

var devScriptOrder = []string{"dev", "start", "serve", "preview", "watch"}
var buildScriptOrder = []string{"build", "typecheck", "check"}
var testScriptOrder = []string{"test", "lint", "verify"}

// EnsureVSCodeWorkspace inspects repoRoot for tech-stack manifests and atomically writes
// any missing .vscode/{tasks.json,launch.json,extensions.json} files without overwriting existing ones.
func EnsureVSCodeWorkspace(repoRoot string) (VSCodeBootstrapReport, error) {
	cleanRoot := strings.TrimSpace(repoRoot)
	var report VSCodeBootstrapReport
	if cleanRoot == "" || strings.HasPrefix(cleanRoot, "__demo__") {
		return report, nil
	}

	info, err := os.Stat(cleanRoot)
	if err != nil || !info.IsDir() {
		return report, nil
	}

	vscodeDir := filepath.Join(cleanRoot, ".vscode")
	targets := []string{"tasks.json", "launch.json", "extensions.json"}
	missing := make(map[string]bool, len(targets))
	for _, name := range targets {
		if fileExists(filepath.Join(vscodeDir, name)) {
			report.ExistingFiles = append(report.ExistingFiles, name)
		} else {
			missing[name] = true
		}
	}

	spec := detectRepoVSCodeSpec(cleanRoot)
	report.DetectedStacks = spec.stacks
	if len(missing) == 0 || len(spec.stacks) == 0 {
		return report, nil
	}

	if err := os.MkdirAll(vscodeDir, 0o755); err != nil {
		return report, fmt.Errorf("create .vscode folder: %w", err)
	}

	if missing["tasks.json"] && len(spec.tasks) > 0 {
		payload := vscodeTasksFile{
			Version: "2.0.0",
			Tasks:   spec.tasks,
		}
		if err := writeJSONAtomic(filepath.Join(vscodeDir, "tasks.json"), payload); err != nil {
			return report, err
		}
		report.CreatedFiles = append(report.CreatedFiles, "tasks.json")
	}

	if missing["launch.json"] && len(spec.launches) > 0 {
		payload := vscodeLaunchFile{
			Version:        "0.2.0",
			Configurations: spec.launches,
		}
		if err := writeJSONAtomic(filepath.Join(vscodeDir, "launch.json"), payload); err != nil {
			return report, err
		}
		report.CreatedFiles = append(report.CreatedFiles, "launch.json")
	}

	if missing["extensions.json"] && len(spec.extensions) > 0 {
		payload := vscodeExtensionsFile{
			Recommendations: spec.extensions,
		}
		if err := writeJSONAtomic(filepath.Join(vscodeDir, "extensions.json"), payload); err != nil {
			return report, err
		}
		report.CreatedFiles = append(report.CreatedFiles, "extensions.json")
	}

	return report, nil
}

type detectedVSCodeSpec struct {
	stacks          []string
	tasks           []vscodeTask
	launches        []map[string]any
	extensions      []string
	hasDefaultBuild bool
	hasDefaultTest  bool
}

func (s *detectedVSCodeSpec) addStack(label string) {
	for _, existing := range s.stacks {
		if strings.EqualFold(existing, label) {
			return
		}
	}
	s.stacks = append(s.stacks, label)
}

func (s *detectedVSCodeSpec) addExtension(extID string) {
	for _, existing := range s.extensions {
		if strings.EqualFold(existing, extID) {
			return
		}
	}
	s.extensions = append(s.extensions, extID)
}

func (s *detectedVSCodeSpec) buildGroup() any {
	if !s.hasDefaultBuild {
		s.hasDefaultBuild = true
		return vscodeTaskGroup{Kind: "build", IsDefault: true}
	}
	return "build"
}

func (s *detectedVSCodeSpec) testGroup() any {
	if !s.hasDefaultTest {
		s.hasDefaultTest = true
		return vscodeTaskGroup{Kind: "test", IsDefault: true}
	}
	return "test"
}

func detectRepoVSCodeSpec(root string) detectedVSCodeSpec {
	var spec detectedVSCodeSpec

	hasWails := fileExists(filepath.Join(root, "wails.json"))
	hasGoMod := fileExists(filepath.Join(root, "go.mod"))

	// 1. Wails / Go stack
	if hasWails && hasGoMod {
		spec.addStack("Go (Wails)")
		spec.addExtension("golang.go")
		spec.tasks = append(spec.tasks,
			vscodeTask{
				Label:          "wails: dev",
				Type:           "shell",
				Command:        "wails dev",
				IsBackground:   true,
				ProblemMatcher: []string{},
			},
			vscodeTask{
				Label:          "wails: build",
				Type:           "shell",
				Command:        "wails build",
				Group:          spec.buildGroup(),
				ProblemMatcher: []string{"$go"},
			},
			vscodeTask{
				Label:          "go: test",
				Type:           "shell",
				Command:        "go test ./...",
				Group:          spec.testGroup(),
				ProblemMatcher: []string{"$go"},
			},
		)
		spec.launches = append(spec.launches,
			map[string]any{
				"name":       "Launch Wails Dev",
				"type":       "go",
				"request":    "launch",
				"mode":       "auto",
				"program":    "${workspaceFolder}",
				"buildFlags": "-tags=dev",
				"env": map[string]string{
					"WAILS_ENV": "development",
				},
				"args": []string{},
			},
			map[string]any{
				"name":       "Launch Main (Debug)",
				"type":       "go",
				"request":    "launch",
				"mode":       "auto",
				"program":    "${workspaceFolder}",
				"buildFlags": "-tags=production,debug,devtools",
				"env": map[string]string{
					"WAILS_ENV": "development",
				},
				"args": []string{},
			},
		)
	} else if hasGoMod {
		spec.addStack("Go")
		spec.addExtension("golang.go")
		goEntry := detectGoProgramPath(root)
		if goEntry != "" {
			runArg := "."
			if goEntry != "${workspaceFolder}" {
				runArg = strings.TrimPrefix(goEntry, "${workspaceFolder}/")
			}
			spec.tasks = append(spec.tasks, vscodeTask{
				Label:          "go: run",
				Type:           "shell",
				Command:        "go run " + runArg,
				ProblemMatcher: []string{"$go"},
			})
			spec.launches = append(spec.launches, map[string]any{
				"name":    "Debug Go Program",
				"type":    "go",
				"request": "launch",
				"mode":    "auto",
				"program": goEntry,
				"args":    []string{},
			})
		}
		spec.tasks = append(spec.tasks,
			vscodeTask{
				Label:          "go: build",
				Type:           "shell",
				Command:        "go build ./...",
				Group:          spec.buildGroup(),
				ProblemMatcher: []string{"$go"},
			},
			vscodeTask{
				Label:          "go: test",
				Type:           "shell",
				Command:        "go test ./...",
				Group:          spec.testGroup(),
				ProblemMatcher: []string{"$go"},
			},
		)
	}

	// 2. Root and nested Node / Frontend package.json stacks
	hasTauriDir := fileExists(filepath.Join(root, "src-tauri", "Cargo.toml")) ||
		fileExists(filepath.Join(root, "src-tauri", "tauri.conf.json"))
	if fileExists(filepath.Join(root, "package.json")) {
		appendNodePackageSpec(root, root, "", hasTauriDir, &spec)
	}
	for _, sub := range nestedWebDirs {
		subRoot := filepath.Join(root, sub)
		if fileExists(filepath.Join(subRoot, "package.json")) {
			appendNodePackageSpec(root, subRoot, sub, false, &spec)
		}
	}

	// 3. Python stack
	appendPythonSpec(root, &spec)

	// 4. Rust / Tauri stack
	if fileExists(filepath.Join(root, "Cargo.toml")) {
		appendRustSpec("", &spec)
	} else if fileExists(filepath.Join(root, "src-tauri", "Cargo.toml")) {
		spec.addStack("Tauri (Rust)")
		spec.addExtension("tauri-apps.tauri-vscode")
		appendTauriFallbackSpec(root, &spec)
		appendRustSpec("src-tauri", &spec)
	}

	// 5. .NET stack
	appendDotNetSpec(root, &spec)

	// 6. Flutter / Dart stack
	appendFlutterSpec(root, &spec)

	// 7. Makefile fallback when no primary manifest produced tasks
	if len(spec.tasks) == 0 && fileExists(filepath.Join(root, "Makefile")) {
		spec.addStack("Makefile")
		spec.tasks = append(spec.tasks, vscodeTask{
			Label:          "make: build",
			Type:           "shell",
			Command:        "make",
			Group:          spec.buildGroup(),
			ProblemMatcher: []string{},
		})
	}

	return spec
}

type parsedPackageJSON struct {
	Scripts         map[string]string `json:"scripts"`
	Dependencies    map[string]string `json:"dependencies"`
	DevDependencies map[string]string `json:"devDependencies"`
}

func (p parsedPackageJSON) hasDep(name string) bool {
	if _, ok := p.Dependencies[name]; ok {
		return true
	}
	_, ok := p.DevDependencies[name]
	return ok
}

var scriptPortFlagRe = regexp.MustCompile(`(?:--port(?:=|\s+)|-p\s+)([0-9]{2,5})`)
var localPortURLRe = regexp.MustCompile(`https?://(?:localhost|127\.0\.0\.1):([0-9]{2,5})`)

func appendNodePackageSpec(repoRoot, pkgDir, relSubdir string, isTauriRoot bool, spec *detectedVSCodeSpec) {
	raw, err := os.ReadFile(filepath.Join(pkgDir, "package.json"))
	if err != nil {
		return
	}
	var pkg parsedPackageJSON
	if err := json.Unmarshal(raw, &pkg); err != nil {
		return
	}

	runner := detectPackageManager(pkgDir)
	stackLabel := describeNodeFramework(pkg, runner)
	if relSubdir != "" {
		stackLabel = fmt.Sprintf("%s (%s)", stackLabel, relSubdir)
	}
	spec.addStack(stackLabel)

	if pkg.hasDep("eslint") || fileExists(filepath.Join(pkgDir, "eslint.config.js")) || fileExists(filepath.Join(pkgDir, "eslint.config.mjs")) {
		spec.addExtension("dbaeumer.vscode-eslint")
	}
	if pkg.hasDep("tailwindcss") || pkg.hasDep("@tailwindcss/vite") {
		spec.addExtension("bradlc.vscode-tailwindcss")
	}
	if pkg.hasDep("prettier") {
		spec.addExtension("esbenp.prettier-vscode")
	}
	if pkg.hasDep("vue") || pkg.hasDep("nuxt") {
		spec.addExtension("Vue.volar")
	}
	if pkg.hasDep("svelte") || pkg.hasDep("@sveltejs/kit") {
		spec.addExtension("svelte.svelte-vscode")
	}

	if len(pkg.Scripts) == 0 {
		return
	}

	cwdValue := "${workspaceFolder}"
	var taskOpts *vscodeTaskOptions
	prefix := runner
	if relSubdir != "" {
		cwdValue = "${workspaceFolder}/" + filepath.ToSlash(relSubdir)
		taskOpts = &vscodeTaskOptions{Cwd: cwdValue}
		prefix = relSubdir + ":" + runner
	}

	formatRunCmd := func(script string) string {
		return runner + " run " + script
	}

	primaryDev := ""
	for _, key := range devScriptOrder {
		if _, ok := pkg.Scripts[key]; ok {
			if primaryDev == "" {
				primaryDev = key
			}
			spec.tasks = append(spec.tasks, vscodeTask{
				Label:          fmt.Sprintf("%s: %s", prefix, key),
				Type:           "shell",
				Command:        formatRunCmd(key),
				IsBackground:   key == "dev" || key == "start" || key == "serve" || key == "watch",
				Options:        taskOpts,
				ProblemMatcher: []string{},
			})
		}
	}

	// Include custom dev:* and *:dev scripts dynamically (e.g. tauri:dev, dev:web)
	extraDevKeys := make([]string, 0)
	for k := range pkg.Scripts {
		lower := strings.ToLower(k)
		if strings.HasPrefix(lower, "dev:") || strings.HasSuffix(lower, ":dev") {
			extraDevKeys = append(extraDevKeys, k)
		}
	}
	sort.Strings(extraDevKeys)
	for _, k := range extraDevKeys {
		if primaryDev == "" {
			primaryDev = k
		}
		spec.tasks = append(spec.tasks, vscodeTask{
			Label:          fmt.Sprintf("%s: %s", prefix, k),
			Type:           "shell",
			Command:        formatRunCmd(k),
			IsBackground:   true,
			Options:        taskOpts,
			ProblemMatcher: []string{},
		})
	}

	// Tauri desktop dev task & launch when @tauri-apps/cli or `tauri` script is present
	hasTauriPkg := isTauriRoot || pkg.hasDep("@tauri-apps/cli") || pkg.hasDep("@tauri-apps/api")
	if hasTauriPkg && relSubdir == "" {
		tauriDevArgs := resolveTauriNodeDevArgs(pkg)
		if len(tauriDevArgs) > 0 {
			tauriCmd := runner + " " + strings.Join(tauriDevArgs, " ")
			if _, alreadyAdded := pkg.Scripts["tauri:dev"]; !alreadyAdded {
				spec.tasks = append(spec.tasks, vscodeTask{
					Label:          "tauri: dev",
					Type:           "shell",
					Command:        tauriCmd,
					IsBackground:   true,
					Options:        taskOpts,
					ProblemMatcher: []string{},
				})
			}
			spec.launches = append(spec.launches, map[string]any{
				"name":              fmt.Sprintf("Run Tauri Dev (%s)", tauriCmd),
				"type":              "node",
				"request":           "launch",
				"runtimeExecutable": runner,
				"runtimeArgs":       tauriDevArgs,
				"cwd":               cwdValue,
				"console":           "integratedTerminal",
			})
		}
	}

	for _, key := range buildScriptOrder {
		if _, ok := pkg.Scripts[key]; ok {
			var grp any
			if key == "build" {
				grp = spec.buildGroup()
			}
			matcher := []string{}
			if pkg.hasDep("typescript") {
				matcher = []string{"$tsc"}
			}
			spec.tasks = append(spec.tasks, vscodeTask{
				Label:          fmt.Sprintf("%s: %s", prefix, key),
				Type:           "shell",
				Command:        formatRunCmd(key),
				Options:        taskOpts,
				Group:          grp,
				ProblemMatcher: matcher,
			})
		}
	}

	primaryTest := ""
	for _, key := range testScriptOrder {
		if _, ok := pkg.Scripts[key]; ok {
			if primaryTest == "" && key == "test" {
				primaryTest = key
			}
			var grp any
			if key == "test" {
				grp = spec.testGroup()
			}
			spec.tasks = append(spec.tasks, vscodeTask{
				Label:          fmt.Sprintf("%s: %s", prefix, key),
				Type:           "shell",
				Command:        formatRunCmd(key),
				Options:        taskOpts,
				Group:          grp,
				ProblemMatcher: []string{},
			})
		}
	}
	if primaryTest == "" {
		for _, candidate := range []string{"test:unit", "test:run", "vitest"} {
			if _, ok := pkg.Scripts[candidate]; ok {
				primaryTest = candidate
				break
			}
		}
	}

	if primaryDev != "" {
		cmdStr := formatRunCmd(primaryDev)
		launchName := fmt.Sprintf("Run Dev (%s)", cmdStr)
		if relSubdir != "" {
			launchName = fmt.Sprintf("Run %s Dev (%s)", relSubdir, cmdStr)
		}
		webPort := detectWebDevPort(pkg, primaryDev, repoRoot)
		devLaunch := map[string]any{
			"name":              launchName,
			"type":              "node",
			"request":           "launch",
			"runtimeExecutable": runner,
			"runtimeArgs":       []string{"run", primaryDev},
			"cwd":               cwdValue,
			"console":           "integratedTerminal",
		}
		if webPort > 0 {
			devLaunch["env"] = map[string]string{
				"PORT": strconv.Itoa(webPort),
			}
		}
		spec.launches = append(spec.launches, devLaunch)

		if webPort > 0 {
			browserName := fmt.Sprintf("Open App in Chrome (localhost:%d)", webPort)
			spec.launches = append(spec.launches, map[string]any{
				"name":    browserName,
				"type":    "chrome",
				"request": "launch",
				"url":     fmt.Sprintf("http://localhost:%d", webPort),
				"webRoot": cwdValue,
			})
		}
	}

	if primaryTest != "" {
		testCmdStr := formatRunCmd(primaryTest)
		testLaunchName := fmt.Sprintf("Run Tests (%s)", testCmdStr)
		if relSubdir != "" {
			testLaunchName = fmt.Sprintf("Run %s Tests (%s)", relSubdir, testCmdStr)
		}
		spec.launches = append(spec.launches, map[string]any{
			"name":              testLaunchName,
			"type":              "node",
			"request":           "launch",
			"runtimeExecutable": runner,
			"runtimeArgs":       []string{"run", primaryTest},
			"cwd":               cwdValue,
			"console":           "integratedTerminal",
		})
	}
}

func resolveTauriNodeDevArgs(pkg parsedPackageJSON) []string {
	if _, ok := pkg.Scripts["tauri:dev"]; ok {
		return []string{"run", "tauri:dev"}
	}
	if _, ok := pkg.Scripts["tauri"]; ok {
		return []string{"run", "tauri", "dev"}
	}
	if pkg.hasDep("@tauri-apps/cli") {
		return []string{"exec", "tauri", "dev"}
	}
	return nil
}

func appendTauriFallbackSpec(root string, spec *detectedVSCodeSpec) {
	// If there is no root package.json driving Tauri, add cargo tauri dev
	if fileExists(filepath.Join(root, "package.json")) {
		return
	}
	spec.tasks = append(spec.tasks, vscodeTask{
		Label:          "tauri: dev",
		Type:           "shell",
		Command:        "cargo tauri dev",
		IsBackground:   true,
		ProblemMatcher: []string{},
	})
}

func describeNodeFramework(pkg parsedPackageJSON, runner string) string {
	switch {
	case pkg.hasDep("next"):
		return "Next.js (" + runner + ")"
	case pkg.hasDep("nuxt"):
		return "Nuxt (" + runner + ")"
	case pkg.hasDep("vite"):
		return "Vite (" + runner + ")"
	case pkg.hasDep("electron"):
		return "Electron (" + runner + ")"
	case pkg.hasDep("@angular/core"):
		return "Angular (" + runner + ")"
	case pkg.hasDep("astro"):
		return "Astro (" + runner + ")"
	case pkg.hasDep("typescript"):
		return "TypeScript (" + runner + ")"
	default:
		return "Node.js (" + runner + ")"
	}
}

func detectWebDevPort(pkg parsedPackageJSON, devKey, repoRoot string) int {
	if scriptBody, ok := pkg.Scripts[devKey]; ok {
		if m := scriptPortFlagRe.FindStringSubmatch(scriptBody); len(m) == 2 {
			if p, err := strconv.Atoi(m[1]); err == nil && p > 0 {
				return p
			}
		}
	}
	if repoRoot != "" {
		tauriConf := readFileString(filepath.Join(repoRoot, "src-tauri", "tauri.conf.json"))
		if m := localPortURLRe.FindStringSubmatch(tauriConf); len(m) == 2 {
			if p, err := strconv.Atoi(m[1]); err == nil && p > 0 {
				return p
			}
		}
	}
	switch {
	case pkg.hasDep("next") || pkg.hasDep("nuxt"):
		return 3000
	case pkg.hasDep("vite"):
		return 5173
	case pkg.hasDep("astro"):
		return 4321
	case pkg.hasDep("@angular/core"):
		return 4200
	default:
		return 0
	}
}

func detectPackageManager(dir string) string {
	switch {
	case fileExists(filepath.Join(dir, "pnpm-lock.yaml")):
		return "pnpm"
	case fileExists(filepath.Join(dir, "yarn.lock")):
		return "yarn"
	case fileExists(filepath.Join(dir, "bun.lockb")) || fileExists(filepath.Join(dir, "bun.lock")):
		return "bun"
	default:
		return "npm"
	}
}

func detectGoProgramPath(root string) string {
	if fileExists(filepath.Join(root, "main.go")) {
		return "${workspaceFolder}"
	}
	cmdEntries, err := os.ReadDir(filepath.Join(root, "cmd"))
	if err == nil {
		for _, entry := range cmdEntries {
			if entry.IsDir() && fileExists(filepath.Join(root, "cmd", entry.Name(), "main.go")) {
				return "${workspaceFolder}/cmd/" + entry.Name()
			}
		}
	}
	return ""
}

func appendPythonSpec(root string, spec *detectedVSCodeSpec) {
	pyprojectPath := filepath.Join(root, "pyproject.toml")
	reqPath := filepath.Join(root, "requirements.txt")
	hasManagePy := fileExists(filepath.Join(root, "manage.py"))
	hasMainPy := fileExists(filepath.Join(root, "main.py"))
	hasAppPy := fileExists(filepath.Join(root, "app.py"))

	hasPyProject := fileExists(pyprojectPath)
	hasReqs := fileExists(reqPath)
	if !hasPyProject && !hasReqs && !hasManagePy && !hasMainPy && !hasAppPy {
		return
	}

	spec.addStack("Python")
	spec.addExtension("ms-python.python")
	spec.addExtension("ms-python.debugpy")

	manifestBlob := strings.ToLower(readFileString(pyprojectPath) + "\n" + readFileString(reqPath))
	if strings.Contains(manifestBlob, "ruff") {
		spec.addExtension("charliermarsh.ruff")
	}

	pyCmd := "python"
	if fileExists(filepath.Join(root, "uv.lock")) {
		pyCmd = "uv run python"
	}

	switch {
	case hasManagePy:
		spec.tasks = append(spec.tasks, vscodeTask{
			Label:          "django: runserver",
			Type:           "shell",
			Command:        pyCmd + " manage.py runserver",
			IsBackground:   true,
			ProblemMatcher: []string{},
		})
		spec.launches = append(spec.launches, map[string]any{
			"name":    "Python: Django",
			"type":    "debugpy",
			"request": "launch",
			"program": "${workspaceFolder}/manage.py",
			"args":    []string{"runserver"},
			"django":  true,
		})
	case strings.Contains(manifestBlob, "fastapi") || strings.Contains(manifestBlob, "uvicorn"):
		entryMod := "main:app"
		if !hasMainPy && hasAppPy {
			entryMod = "app:app"
		}
		spec.tasks = append(spec.tasks, vscodeTask{
			Label:          "fastapi: dev",
			Type:           "shell",
			Command:        pyCmd + " -m uvicorn " + entryMod + " --reload",
			IsBackground:   true,
			ProblemMatcher: []string{},
		})
		spec.launches = append(spec.launches, map[string]any{
			"name":    "Python: FastAPI (Uvicorn)",
			"type":    "debugpy",
			"request": "launch",
			"module":  "uvicorn",
			"args":    []string{entryMod, "--reload"},
			"jinja":   true,
		})
	default:
		entryFile := "${file}"
		if hasMainPy {
			entryFile = "${workspaceFolder}/main.py"
			spec.tasks = append(spec.tasks, vscodeTask{
				Label:          "python: run main.py",
				Type:           "shell",
				Command:        pyCmd + " main.py",
				ProblemMatcher: []string{},
			})
		} else if hasAppPy {
			entryFile = "${workspaceFolder}/app.py"
			spec.tasks = append(spec.tasks, vscodeTask{
				Label:          "python: run app.py",
				Type:           "shell",
				Command:        pyCmd + " app.py",
				ProblemMatcher: []string{},
			})
		}
		spec.launches = append(spec.launches, map[string]any{
			"name":    "Python: Run File",
			"type":    "debugpy",
			"request": "launch",
			"program": entryFile,
			"console": "integratedTerminal",
		})
	}

	if strings.Contains(manifestBlob, "pytest") || dirExists(filepath.Join(root, "tests")) {
		spec.tasks = append(spec.tasks, vscodeTask{
			Label:          "python: pytest",
			Type:           "shell",
			Command:        pyCmd + " -m pytest",
			Group:          spec.testGroup(),
			ProblemMatcher: []string{},
		})
	}
}

func appendRustSpec(relSubdir string, spec *detectedVSCodeSpec) {
	if relSubdir == "" {
		spec.addStack("Rust")
	}
	spec.addExtension("rust-lang.rust-analyzer")
	spec.addExtension("vadimcn.vscode-lldb")

	var opts *vscodeTaskOptions
	cwd := "${workspaceFolder}"
	if relSubdir != "" {
		cwd = "${workspaceFolder}/" + filepath.ToSlash(relSubdir)
		opts = &vscodeTaskOptions{Cwd: cwd}
	}

	spec.tasks = append(spec.tasks,
		vscodeTask{
			Label:          "cargo: run",
			Type:           "shell",
			Command:        "cargo run",
			Options:        opts,
			ProblemMatcher: []string{"$rustc"},
		},
		vscodeTask{
			Label:          "cargo: build",
			Type:           "shell",
			Command:        "cargo build",
			Options:        opts,
			Group:          spec.buildGroup(),
			ProblemMatcher: []string{"$rustc"},
		},
		vscodeTask{
			Label:          "cargo: test",
			Type:           "shell",
			Command:        "cargo test",
			Options:        opts,
			Group:          spec.testGroup(),
			ProblemMatcher: []string{"$rustc"},
		},
	)
	spec.launches = append(spec.launches,
		map[string]any{
			"name":    "Debug Rust (Cargo)",
			"type":    "lldb",
			"request": "launch",
			"cargo": map[string]any{
				"args": []string{"build"},
			},
			"args": []string{},
			"cwd":  cwd,
		},
		map[string]any{
			"name":    "Debug Rust Tests (Cargo)",
			"type":    "lldb",
			"request": "launch",
			"cargo": map[string]any{
				"args": []string{"test", "--no-run"},
			},
			"args": []string{},
			"cwd":  cwd,
		},
	)
}

func appendDotNetSpec(root string, spec *detectedVSCodeSpec) {
	slnFiles, _ := filepath.Glob(filepath.Join(root, "*.sln"))
	csprojFiles, _ := filepath.Glob(filepath.Join(root, "*.csproj"))
	if len(slnFiles) == 0 && len(csprojFiles) == 0 {
		return
	}
	spec.addStack(".NET")
	spec.addExtension("ms-dotnettools.csdevkit")
	spec.addExtension("ms-dotnettools.csharp")

	spec.tasks = append(spec.tasks,
		vscodeTask{
			Label:          "dotnet: watch run",
			Type:           "shell",
			Command:        "dotnet watch run",
			IsBackground:   true,
			ProblemMatcher: []string{"$msCompile"},
		},
		vscodeTask{
			Label:          "dotnet: build",
			Type:           "shell",
			Command:        "dotnet build",
			Group:          spec.buildGroup(),
			ProblemMatcher: []string{"$msCompile"},
		},
		vscodeTask{
			Label:          "dotnet: test",
			Type:           "shell",
			Command:        "dotnet test",
			Group:          spec.testGroup(),
			ProblemMatcher: []string{"$msCompile"},
		},
	)
	spec.launches = append(spec.launches, map[string]any{
		"name":    "Run .NET Watch",
		"type":    "node-terminal",
		"request": "launch",
		"command": "dotnet run",
		"cwd":     "${workspaceFolder}",
	})
}

func appendFlutterSpec(root string, spec *detectedVSCodeSpec) {
	pubspec := filepath.Join(root, "pubspec.yaml")
	if !fileExists(pubspec) {
		return
	}
	raw := readFileString(pubspec)
	isFlutter := strings.Contains(raw, "flutter:")
	if isFlutter {
		spec.addStack("Flutter")
		spec.addExtension("Dart-Code.flutter")
	} else {
		spec.addStack("Dart")
	}
	spec.addExtension("Dart-Code.dart-code")

	if isFlutter {
		spec.tasks = append(spec.tasks,
			vscodeTask{
				Label:          "flutter: run",
				Type:           "shell",
				Command:        "flutter run",
				IsBackground:   true,
				ProblemMatcher: []string{},
			},
			vscodeTask{
				Label:          "flutter: test",
				Type:           "shell",
				Command:        "flutter test",
				Group:          spec.testGroup(),
				ProblemMatcher: []string{},
			},
		)
		spec.launches = append(spec.launches, map[string]any{
			"name":    "Flutter: Run Dev",
			"type":    "dart",
			"request": "launch",
			"program": "lib/main.dart",
		})
	} else {
		spec.tasks = append(spec.tasks, vscodeTask{
			Label:          "dart: test",
			Type:           "shell",
			Command:        "dart test",
			Group:          spec.testGroup(),
			ProblemMatcher: []string{},
		})
		spec.launches = append(spec.launches, map[string]any{
			"name":    "Dart: Run CLI",
			"type":    "dart",
			"request": "launch",
			"program": "bin/main.dart",
		})
	}
}

func writeJSONAtomic(destPath string, v any) error {
	raw, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return fmt.Errorf("marshal %s: %w", filepath.Base(destPath), err)
	}
	raw = append(raw, '\n')

	var rnd [6]byte
	_, _ = rand.Read(rnd[:])
	tmpPath := fmt.Sprintf("%s.%s.tmp", destPath, hex.EncodeToString(rnd[:]))
	if err := os.WriteFile(tmpPath, raw, 0o644); err != nil {
		return fmt.Errorf("write temp %s: %w", filepath.Base(destPath), err)
	}
	if err := os.Rename(tmpPath, destPath); err != nil {
		_ = os.Remove(tmpPath)
		return fmt.Errorf("commit %s: %w", filepath.Base(destPath), err)
	}
	return nil
}

func fileExists(path string) bool {
	info, err := os.Stat(path)
	return err == nil && !info.IsDir()
}

func dirExists(path string) bool {
	info, err := os.Stat(path)
	return err == nil && info.IsDir()
}

func readFileString(path string) string {
	raw, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	return string(raw)
}
