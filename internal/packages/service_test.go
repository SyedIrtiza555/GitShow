package packages

import (
	"context"
	"strings"
	"testing"
	"time"
)

func TestPackageServiceDoctorDryRunAndBackups(t *testing.T) {
	svc := NewService(t.TempDir())

	// PATH Doctor
	doc, err := svc.RunDoctor()
	if err != nil || doc == nil || doc.TotalPathDirs == 0 {
		t.Fatalf("RunDoctor failed: err=%v doc=%+v", err, doc)
	}

	// Dry-run safety (seed a tiny cache so syncState is instant)
	set := svc.GetSettings()
	set.DryRunMode = true
	set.ScanWingetApps = false
	for k := range set.EnabledProviders {
		set.EnabledProviders[k] = false
	}
	if _, err := svc.SaveSettings(set); err != nil {
		t.Fatalf("SaveSettings failed: %v", err)
	}
	// Save a second time to verify rolling backup creation
	set.MaxBackups = 3
	snap, err := svc.SaveSettings(set)
	if err != nil {
		t.Fatalf("second SaveSettings failed: %v", err)
	}
	if len(snap.Backups) == 0 {
		t.Fatalf("expected rolling backup to be created on settings overwrite")
	}

	// Verify DryRun action
	var chunks []string
	svc.SetOutputListener(func(c string) { chunks = append(chunks, c) })
	res, err := svc.RunAction(ActionRequest{
		Action:  "install",
		Manager: "uv",
		Id:      "ruff",
		Name:    "ruff",
	})
	if err != nil || !res.Ok || res.Outcome != "Simulated" {
		t.Fatalf("expected simulated dry-run success, got err=%v res=%+v", err, res)
	}
	if !strings.Contains(strings.Join(chunks, ""), "uv tool install ruff") {
		t.Fatalf("expected streamed dry-run command output, got %v", chunks)
	}

	// Verify streaming cancel
	var streamed []string
	ctx, cancel := context.WithCancel(context.Background())
	go func() {
		time.Sleep(120 * time.Millisecond)
		cancel()
	}()
	_, streamErr := runStreamingCmd(ctx, func(chunk string) {
		streamed = append(streamed, chunk)
	}, "cmd.exe", "/c", "echo ready1 & ping -n 5 127.0.0.1")
	if streamErr == nil {
		t.Fatalf("expected canceled error from runStreamingCmd")
	}
	if !strings.Contains(strings.Join(streamed, ""), "ready1") {
		t.Fatalf("expected streamed chunk before cancellation, got %v", streamed)
	}
}
