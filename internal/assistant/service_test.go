package assistant

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"gitgraph/internal/buffmap"
)

func TestAssistantLocalDeterministicAndSwarmLoop(t *testing.T) {
	fakeHome := t.TempDir()
	dataDir := t.TempDir()
	repo := t.TempDir()
	t.Setenv("BUFF_HOME", filepath.Join(fakeHome, ".buff"))

	_ = os.WriteFile(filepath.Join(repo, "README.md"), []byte("# App\nCore docs."), 0644)
	_ = os.WriteFile(filepath.Join(repo, "big.go"), []byte(strings.Repeat("package main // code\n", 300)), 0644)

	buffSvc := buffmap.NewService(fakeHome)
	if _, err := buffSvc.InitWorkspace(repo, "UnifiedApp", "Ship clean low-token workflow"); err != nil {
		t.Fatal(err)
	}

	svc := NewService(dataDir, fakeHome, buffSvc)

	// 1. Local 0-token deterministic analyzer mode
	if _, err := svc.SaveConfig(ProviderConfig{Provider: "local", SwarmMode: true}); err != nil {
		t.Fatal(err)
	}
	localRes, err := svc.RunTurn(TurnRequest{
		RepoPath:        repo,
		ActiveWorkspace: "specs",
		ActiveSpecID:    "S01",
		Prompt:          "Analyze S01 and create a handoff pack",
		SwarmPlan:       true,
	})
	if err != nil {
		t.Fatalf("local RunTurn failed: %v", err)
	}
	if localRes.Handoff == nil || !strings.Contains(localRes.Handoff.HandoffPrompt, "S01") {
		t.Fatalf("expected deterministic handoff referencing S01, got %+v", localRes.Handoff)
	}

	// 2. Mock OpenAI-compatible server for 4-stage diversified Swarm Loop
	var callCount int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := atomic.AddInt32(&callCount, 1)
		content := "- Extend S01\n- Verify Mounted In App"
		if n == 3 {
			content = `{"title":"S01 Polish Plan","gate":"CUT","targetSpecs":["S01"],"kept":["Extend S01 cleanly"],"cut":["No extra dependencies"],"safetyFloor":["Atomic writes only"],"filesToRead":["README.md"],"mountedIn":["App"],"handoffPrompt":"Read README.md and implement S01.","summaryMarkdown":"Swarm plan ready for **S01**."}`
		}
		_ = json.NewEncoder(w).Encode(map[string]any{
			"choices": []map[string]any{
				{"message": map[string]string{"content": content}},
			},
		})
	}))
	defer srv.Close()

	if _, err := svc.SaveConfig(ProviderConfig{
		Provider:  "groq",
		APIKey:    "test-key",
		BaseURL:   srv.URL,
		Model:     "test-model",
		SwarmMode: true,
	}); err != nil {
		t.Fatal(err)
	}

	var emitted []SwarmStageEvent
	svc.SetStageListener(func(ev SwarmStageEvent) {
		emitted = append(emitted, ev)
	})

	swarmRes, err := svc.RunTurn(TurnRequest{
		RepoPath:        repo,
		ActiveWorkspace: "specs",
		ActiveSpecID:    "S01",
		Prompt:          "Plan a clean S01 update",
		SwarmPlan:       true,
	})
	if err != nil {
		t.Fatalf("swarm RunTurn failed: %v", err)
	}
	if atomic.LoadInt32(&callCount) != 3 {
		t.Fatalf("expected 3 specialized LLM swarm passes after local Scout, got %d", callCount)
	}
	if swarmRes.Handoff == nil || swarmRes.Handoff.Title != "S01 Polish Plan" {
		t.Fatalf("expected synthesized HandoffPlan, got %+v", swarmRes.Handoff)
	}
	if len(swarmRes.Stages) != 4 || len(emitted) < 4 {
		t.Fatalf("expected 4 swarm stages (scout, critic, safety, synthesizer), got %d", len(swarmRes.Stages))
	}
}
