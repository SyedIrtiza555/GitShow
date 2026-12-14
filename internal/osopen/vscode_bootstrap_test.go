package osopen

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestEnsureVSCodeWorkspaceBootstrapsHybridWailsAndVite(t *testing.T) {
	repo := t.TempDir()
	if err := os.WriteFile(filepath.Join(repo, "go.mod"), []byte("module example.com/app\ngo 1.23\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(repo, "wails.json"), []byte(`{"name":"demo"}`), 0o644); err != nil {
		t.Fatal(err)
	}
	feDir := filepath.Join(repo, "frontend")
	if err := os.MkdirAll(feDir, 0o755); err != nil {
		t.Fatal(err)
	}
	pkgJSON := `{
  "name": "web",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "test": "vitest run"
  },
  "dependencies": {
    "tailwindcss": "^4.0.0"
  },
  "devDependencies": {
    "typescript": "^5.6.0",
    "vite": "^7.0.0"
  }
}`
	if err := os.WriteFile(filepath.Join(feDir, "package.json"), []byte(pkgJSON), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(feDir, "pnpm-lock.yaml"), []byte("lockfileVersion: '9.0'\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	report, err := EnsureVSCodeWorkspace(repo)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if len(report.CreatedFiles) != 3 {
		t.Fatalf("expected 3 created files, got %v", report.CreatedFiles)
	}
	if len(report.DetectedStacks) < 2 {
		t.Fatalf("expected hybrid stacks detected, got %v", report.DetectedStacks)
	}

	tasksRaw, err := os.ReadFile(filepath.Join(repo, ".vscode", "tasks.json"))
	if err != nil {
		t.Fatal(err)
	}
	var tasksParsed vscodeTasksFile
	if err := json.Unmarshal(tasksRaw, &tasksParsed); err != nil {
		t.Fatalf("invalid tasks.json: %v", err)
	}
	tasksStr := string(tasksRaw)
	if !strings.Contains(tasksStr, "wails dev") || !strings.Contains(tasksStr, "pnpm run dev") {
		t.Fatalf("expected wails dev and pnpm run dev tasks, got:\n%s", tasksStr)
	}

	launchRaw, err := os.ReadFile(filepath.Join(repo, ".vscode", "launch.json"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(launchRaw), "Launch Wails Dev") || !strings.Contains(string(launchRaw), "Run frontend Dev") {
		t.Fatalf("expected Wails + frontend launch configs, got:\n%s", string(launchRaw))
	}

	extRaw, err := os.ReadFile(filepath.Join(repo, ".vscode", "extensions.json"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(extRaw), "golang.go") || !strings.Contains(string(extRaw), "bradlc.vscode-tailwindcss") {
		t.Fatalf("expected Go + Tailwind extension recommendations, got:\n%s", string(extRaw))
	}
}

func TestEnsureVSCodeWorkspaceFillsOnlyMissingFilesWithoutOverwriting(t *testing.T) {
	repo := t.TempDir()
	if err := os.WriteFile(filepath.Join(repo, "pyproject.toml"), []byte("[project]\ndependencies = [\"fastapi\", \"uvicorn\", \"pytest\"]\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(repo, "main.py"), []byte("app = object()\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	vscodeDir := filepath.Join(repo, ".vscode")
	if err := os.MkdirAll(vscodeDir, 0o755); err != nil {
		t.Fatal(err)
	}
	customLaunch := "{\n  \"custom\": true\n}\n"
	launchPath := filepath.Join(vscodeDir, "launch.json")
	if err := os.WriteFile(launchPath, []byte(customLaunch), 0o644); err != nil {
		t.Fatal(err)
	}

	report, err := EnsureVSCodeWorkspace(repo)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if len(report.ExistingFiles) != 1 || report.ExistingFiles[0] != "launch.json" {
		t.Fatalf("expected launch.json preserved, got existing=%v", report.ExistingFiles)
	}
	if len(report.CreatedFiles) != 2 {
		t.Fatalf("expected tasks.json + extensions.json created, got %v", report.CreatedFiles)
	}

	afterLaunch, err := os.ReadFile(launchPath)
	if err != nil {
		t.Fatal(err)
	}
	if string(afterLaunch) != customLaunch {
		t.Fatalf("existing launch.json was modified: %s", string(afterLaunch))
	}

	tasksRaw, err := os.ReadFile(filepath.Join(vscodeDir, "tasks.json"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(tasksRaw), "uvicorn main:app --reload") {
		t.Fatalf("expected FastAPI uvicorn task, got:\n%s", string(tasksRaw))
	}
}

func TestEnsureVSCodeWorkspaceSkipsDemoAndUnknownEmptyDir(t *testing.T) {
	empty := t.TempDir()
	report, err := EnsureVSCodeWorkspace(empty)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(report.CreatedFiles) != 0 {
		t.Fatalf("expected no files for empty dir, got %v", report.CreatedFiles)
	}
	if _, statErr := os.Stat(filepath.Join(empty, ".vscode")); !os.IsNotExist(statErr) {
		t.Fatalf("did not expect .vscode directory created for empty non-stack folder")
	}

	demoReport, err := EnsureVSCodeWorkspace("__demo__/showcase")
	if err != nil || len(demoReport.CreatedFiles) != 0 {
		t.Fatalf("expected demo path skipped cleanly")
	}
}

func TestEnsureVSCodeWorkspaceBootstrapsReactRustTauriWithRuntimeExecutableAndTest(t *testing.T) {
	repo := t.TempDir()

	rootPkg := `{
  "name": "stryd",
  "scripts": {
    "dev": "vite --mode stryd --port 5174",
    "build": "tsc && vite build",
    "test": "vitest run",
    "tauri": "tauri"
  },
  "devDependencies": {
    "@tauri-apps/cli": "^2.0.0",
    "typescript": "^5.6.0",
    "vite": "^7.0.0",
    "vitest": "^3.0.0"
  }
}`
	if err := os.WriteFile(filepath.Join(repo, "package.json"), []byte(rootPkg), 0o644); err != nil {
		t.Fatal(err)
	}

	tauriDir := filepath.Join(repo, "src-tauri")
	if err := os.MkdirAll(tauriDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(tauriDir, "Cargo.toml"), []byte("[package]\nname = \"stryd\"\nversion = \"0.2.0\"\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(tauriDir, "tauri.conf.json"), []byte(`{"build":{"devUrl":"http://localhost:5174"}}`), 0o644); err != nil {
		t.Fatal(err)
	}

	report, err := EnsureVSCodeWorkspace(repo)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(report.CreatedFiles) != 3 {
		t.Fatalf("expected 3 created files, got %v", report.CreatedFiles)
	}

	launchRaw, err := os.ReadFile(filepath.Join(repo, ".vscode", "launch.json"))
	if err != nil {
		t.Fatal(err)
	}
	var launchParsed vscodeLaunchFile
	if err := json.Unmarshal(launchRaw, &launchParsed); err != nil {
		t.Fatalf("invalid launch.json: %v", err)
	}
	if launchParsed.Version != "0.2.0" {
		t.Fatalf("expected version 0.2.0, got %s", launchParsed.Version)
	}

	launchStr := string(launchRaw)
	for _, expected := range []string{
		`"runtimeExecutable": "npm"`,
		`"Run Dev (npm run dev)"`,
		`"Run Tests (npm run test)"`,
		`"Run Tauri Dev (npm run tauri dev)"`,
		`"Debug Rust (Cargo)"`,
		`"Debug Rust Tests (Cargo)"`,
		`"http://localhost:5174"`,
	} {
		if !strings.Contains(launchStr, expected) {
			t.Fatalf("expected %s in generated launch.json, got:\n%s", expected, launchStr)
		}
	}
}
