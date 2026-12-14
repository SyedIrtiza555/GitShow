package scripts

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStripJSONCPreservesURLsAndRemovesCommentsAndTrailingCommas(t *testing.T) {
	raw := []byte(`{
  // VS Code launch comment
  "version": "0.2.0",
  /* multi-line
     comment */
  "configurations": [
    {
      "name": "Web",
      "url": "http://localhost:5173", // inline comment after URL
    },
  ],
}`)
	cleaned := string(stripJSONC(raw))
	if !strings.Contains(cleaned, `"http://localhost:5173"`) {
		t.Fatalf("expected URL inside string literal preserved, got:\n%s", cleaned)
	}
	if strings.Contains(cleaned, "VS Code launch comment") || strings.Contains(cleaned, "inline comment") {
		t.Fatalf("expected comments stripped, got:\n%s", cleaned)
	}
}

func TestDetectScriptsReadsLaunchJSONAndTauriRustWorkspace(t *testing.T) {
	repo := t.TempDir()

	// 1. Tauri src-tauri/Cargo.toml
	tauriDir := filepath.Join(repo, "src-tauri")
	if err := os.MkdirAll(tauriDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(tauriDir, "Cargo.toml"), []byte("[package]\nname = \"stryd\"\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	// 2. Claude-style v0.0.1 launch.json with runtimeExecutable + runtimeArgs + port
	claudeDir := filepath.Join(repo, ".claude")
	if err := os.MkdirAll(claudeDir, 0o755); err != nil {
		t.Fatal(err)
	}
	claudeLaunch := `{
  "version": "0.0.1",
  "configurations": [
    {
      "name": "dev",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "dev"],
      "port": 5173
    }
  ]
}`
	if err := os.WriteFile(filepath.Join(claudeDir, "launch.json"), []byte(claudeLaunch), 0o644); err != nil {
		t.Fatal(err)
	}

	// 3. VS Code JSONC launch.json with npm run test
	vscodeDir := filepath.Join(repo, ".vscode")
	if err := os.MkdirAll(vscodeDir, 0o755); err != nil {
		t.Fatal(err)
	}
	vscodeLaunch := `{
  // Comment header
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Run Tests",
      "type": "node",
      "request": "launch",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "test"],
      "cwd": "${workspaceFolder}",
    }
  ]
}`
	if err := os.WriteFile(filepath.Join(vscodeDir, "launch.json"), []byte(vscodeLaunch), 0o644); err != nil {
		t.Fatal(err)
	}

	det := NewDetector()
	detected := det.DetectScripts(repo)

	var cmds []string
	for _, sc := range detected {
		cmds = append(cmds, sc.DisplayCommand)
	}
	joined := strings.Join(cmds, "\n")

	for _, want := range []string{
		"npm run dev",
		"npm run test",
		"cargo test --manifest-path src-tauri/Cargo.toml",
		"cargo check --manifest-path src-tauri/Cargo.toml",
	} {
		if !strings.Contains(joined, want) {
			t.Fatalf("expected %q in detected commands, got:\n%s", want, joined)
		}
	}
}
