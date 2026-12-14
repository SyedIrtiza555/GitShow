package agents

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestAgentScanHealthAndZeroTokenJunctionSync(t *testing.T) {
	fakeHome := t.TempDir()
	dataDir := t.TempDir()

	// Seed a canonical skill in Desktop/My Skills/my-skill/SKILL.md
	srcSkillDir := filepath.Join(fakeHome, "Desktop", "My Skills", "demo-skill")
	if err := os.MkdirAll(srcSkillDir, 0755); err != nil {
		t.Fatal(err)
	}
	srcSkillMd := filepath.Join(srcSkillDir, "SKILL.md")
	skillBody := "---\nname: demo-skill\ndescription: Short crisp trigger description.\n---\n# Demo\nBody text.\n"
	if err := os.WriteFile(srcSkillMd, []byte(skillBody), 0644); err != nil {
		t.Fatal(err)
	}

	// Seed a missing-frontmatter skill and protected MCP config in ~/.gemini
	badSkillDir := filepath.Join(fakeHome, ".gemini", "config", "skills", "bad-skill")
	_ = os.MkdirAll(badSkillDir, 0755)
	_ = os.WriteFile(filepath.Join(badSkillDir, "SKILL.md"), []byte("# No Frontmatter\n"), 0644)
	mcpPath := filepath.Join(fakeHome, ".gemini", "config", "mcp_config.json")
	_ = os.WriteFile(mcpPath, []byte(`{"mcpServers":{}}`), 0644)

	// Seed an existing physical duplicate in ~/.claude/skills/demo-skill so we verify backup + junction replace
	oldClaudeDir := filepath.Join(fakeHome, ".claude", "skills", "demo-skill")
	_ = os.MkdirAll(oldClaudeDir, 0755)
	_ = os.WriteFile(filepath.Join(oldClaudeDir, "SKILL.md"), []byte("old copy"), 0644)

	svc := NewService(dataDir, fakeHome)

	// 1. Verify scan & health flags
	profiles, err := svc.ScanAgents()
	if err != nil {
		t.Fatalf("ScanAgents failed: %v", err)
	}
	var agy *AgentProfile
	for i := range profiles {
		if profiles[i].AgentID == "antigravity" {
			agy = &profiles[i]
		}
	}
	if agy == nil || !agy.Installed {
		t.Fatalf("expected antigravity profile to be installed")
	}
	if agy.BloatedCount == 0 {
		t.Fatalf("expected Missing Frontmatter skill to increment BloatedCount")
	}

	// 2. Verify Read-Only MCP guard blocks accidental write
	if _, err := svc.WriteSpecFile(mcpPath, `{}`, true, false); err == nil {
		t.Fatalf("expected protected mcp_config.json write to fail without allowProtected")
	}

	// 3. Verify Dry-Run Junction Sync does not mutate
	dryRes, err := svc.SyncSkillJunction(srcSkillMd, "demo-skill", []string{"claude", "agent-hub"}, true)
	if err != nil || !dryRes.Ok || !dryRes.DryRun {
		t.Fatalf("dry-run junction sync failed: err=%v res=%+v", err, dryRes)
	}

	// 4. Verify real NTFS Junction Sync backs up old copy & creates working junctions
	syncRes, err := svc.SyncSkillJunction(srcSkillMd, "demo-skill", []string{"claude", "agent-hub"}, false)
	if err != nil || !syncRes.Ok {
		t.Fatalf("junction sync failed: err=%v res=%+v", err, syncRes)
	}
	if len(syncRes.Results) != 2 {
		t.Fatalf("expected 2 results, got %d", len(syncRes.Results))
	}
	if syncRes.Results[0].BackupPath == "" {
		t.Fatalf("expected old claude physical folder to be backed up before replacing with junction")
	}

	// 5. Verify junction reads live canonical content and is detected on rescan
	linkedMd := filepath.Join(fakeHome, ".agents", "skills", "demo-skill", "SKILL.md")
	got, err := os.ReadFile(linkedMd)
	if err != nil || !strings.Contains(string(got), "Short crisp trigger") {
		t.Fatalf("expected junctioned file to reflect canonical content, got err=%v content=%q", err, string(got))
	}

	profilesAfter, err := svc.ScanAgents()
	if err != nil {
		t.Fatal(err)
	}
	foundJunction := false
	for _, p := range profilesAfter {
		if p.AgentID == "claude" && p.JunctionCount >= 1 {
			foundJunction = true
		}
	}
	if !foundJunction {
		t.Fatalf("expected claude profile to report JunctionCount >= 1 after sync")
	}

	// 6. Verify toggle .disabled works
	toggled, err := svc.ToggleSpecItem(filepath.Join(badSkillDir, "SKILL.md"))
	if err != nil || !strings.HasSuffix(toggled, ".disabled") {
		t.Fatalf("expected toggle to append .disabled, got err=%v path=%s", err, toggled)
	}
}
