package buffmap

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBuffMapScanInitDoctorAndContextPack(t *testing.T) {
	fakeHome := t.TempDir()
	repo := t.TempDir()
	t.Setenv("BUFF_HOME", filepath.Join(fakeHome, ".buff"))

	// Seed some source files so repo footprint > chunk footprint
	_ = os.WriteFile(filepath.Join(repo, "README.md"), []byte("# Demo Repo\nSmall readme."), 0644)
	_ = os.WriteFile(filepath.Join(repo, "big.go"), []byte("// @lat: [[architecture#Overview]]\n"+strings.Repeat("package main // padding\n", 400)), 0644)

	svc := NewService(fakeHome)

	// 1. Init non-destructively
	detail, err := svc.InitWorkspace(repo, "DemoApp", "Test low-token workflow")
	if err != nil {
		t.Fatalf("InitWorkspace failed: %v", err)
	}
	if !detail.HasBuff || !detail.HasLat {
		t.Fatalf("expected .buff and lat.md to be initialized")
	}
	if len(detail.Chunks) != 1 || detail.Chunks[0].ID != "S01" {
		t.Fatalf("expected initial S01 chunk, got %+v", detail.Chunks)
	}
	if detail.Chunks[0].SavingsPercent < 50 {
		t.Fatalf("expected high token savings %% vs big.go, got %d%%", detail.Chunks[0].SavingsPercent)
	}
	if detail.LatAnchorCount != 1 {
		t.Fatalf("expected 1 @lat anchor, got %d", detail.LatAnchorCount)
	}

	// 2. Context pack contains HUD, S01, and Safety Floor
	pack, err := svc.BuildChunkContextPack(repo, "S01")
	if err != nil {
		t.Fatalf("BuildChunkContextPack failed: %v", err)
	}
	if !strings.Contains(pack, "[ BUFF HUD  ]") || !strings.Contains(pack, "S01") || !strings.Contains(pack, "Safety Floor") {
		t.Fatalf("unexpected context pack output:\n%s", pack)
	}

	// 3. Doctor detects broken chunk file
	brokenMap := "# Buff Spec Map\n\n| ID | Capability | Mounted In | Code Chunk | Spec Anchor |\n| :--- | :--- | :--- | :--- | :--- |\n| `S02` | Missing Test | `UI` | `does_not_exist.go` | `-` |\n"
	if _, err := svc.SaveBuffFile(repo, ".buff/map.md", brokenMap); err != nil {
		t.Fatalf("SaveBuffFile failed: %v", err)
	}
	after, err := svc.ScanWorkspace(repo)
	if err != nil {
		t.Fatal(err)
	}
	foundMissingErr := false
	for _, f := range after.Findings {
		if f.Severity == "error" && strings.Contains(f.Message, "does_not_exist.go") {
			foundMissingErr = true
		}
	}
	if !foundMissingErr {
		t.Fatalf("expected Buff Doctor to report missing file, got %+v", after.Findings)
	}

	// 4. Global ~/.buff/ profile save & reload
	if _, err := svc.SaveGlobalProfile("coding-style.md", "# Custom Style\n- Keep clean\n"); err != nil {
		t.Fatalf("SaveGlobalProfile failed: %v", err)
	}
	prof, err := svc.GetGlobalProfile()
	if err != nil || !strings.Contains(prof.CodingStyle, "Keep clean") {
		t.Fatalf("expected global profile to persist, got err=%v prof=%+v", err, prof)
	}
}
