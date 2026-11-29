package git

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"gitgraph/internal/graph"
	"gitgraph/internal/models"
)

func TestGitFlowSnapshotAndStagingEndToEnd(t *testing.T) {
	ctx := context.Background()
	tmp := t.TempDir()

	runner := NewRunner()
	svc := NewService(runner, graph.NewLayoutEngine())

	initRes := svc.InitializeRepository(ctx, tmp)
	if !initRes.Ok {
		t.Fatalf("InitializeRepository failed: %s", initRes.Message)
	}

	runner.Run(ctx, tmp, []string{"config", "user.name", "Irtiza"}, true)
	runner.Run(ctx, tmp, []string{"config", "user.email", "irtiza@example.com"}, true)

	// 1. Commit v0.1 on main
	readme := filepath.Join(tmp, "README.md")
	_ = os.WriteFile(readme, []byte("# GitGraph v4\n"), 0o644)
	turn := svc.StageAllAndCommit(ctx, tmp, "Initial production commit", false)
	if !turn.Ok {
		t.Fatalf("StageAllAndCommit failed: %s - %s", turn.Summary, turn.Detail)
	}
	svc.CreateTag(ctx, tmp, "v0.1", "", "Initial tag", false)

	// 2. Create develop & feature/ui
	svc.CreateBranch(ctx, tmp, "develop", "main", true)
	_ = os.WriteFile(readme, []byte("# GitGraph v4\nDevelop work\n"), 0o644)
	svc.StageAllAndCommit(ctx, tmp, "Setup develop integration", false)

	svc.CreateBranch(ctx, tmp, "feature/swimlanes", "develop", true)
	_ = os.WriteFile(filepath.Join(tmp, "swimlane.txt"), []byte("swimlane canvas\n"), 0o644)
	svc.StageAllAndCommit(ctx, tmp, "Add swimlane canvas", false)

	// 3. Create dirty workspace change to verify hunk diff
	_ = os.WriteFile(filepath.Join(tmp, "swimlane.txt"), []byte("swimlane canvas\nupdated line\n"), 0o644)

	snap, err := svc.LoadSnapshot(ctx, tmp, 50)
	if err != nil {
		t.Fatalf("LoadSnapshot failed: %v", err)
	}

	if snap.Head.DisplayName != "feature/swimlanes" {
		t.Errorf("expected HEAD on feature/swimlanes, got %q", snap.Head.DisplayName)
	}
	if len(snap.Commits) != 3 {
		t.Fatalf("expected 3 commits, got %d", len(snap.Commits))
	}
	if snap.Workspace.TotalChangedCount != 1 {
		t.Errorf("expected 1 dirty file, got %d", snap.Workspace.TotalChangedCount)
	}

	rolesFound := map[models.SwimlaneRole]bool{}
	for _, c := range snap.Commits {
		rolesFound[c.SwimlaneRole] = true
	}
	if !rolesFound[models.RoleProduction] || !rolesFound[models.RoleDevelop] || !rolesFound[models.RoleFeature] {
		t.Errorf("expected production, develop, and feature swimlane roles in snapshot, got %+v", rolesFound)
	}
}

func TestPrepareInteractiveRebaseSkipsMergeCommits(t *testing.T) {
	ctx := context.Background()
	tmp := t.TempDir()

	runner := NewRunner()
	svc := NewService(runner, graph.NewLayoutEngine())

	if res := svc.InitializeRepository(ctx, tmp); !res.Ok {
		t.Fatalf("init failed: %s", res.Message)
	}
	runner.Run(ctx, tmp, []string{"config", "user.name", "Irtiza"}, true)
	runner.Run(ctx, tmp, []string{"config", "user.email", "irtiza@example.com"}, true)

	_ = os.WriteFile(filepath.Join(tmp, "a.txt"), []byte("base\n"), 0o644)
	svc.StageAllAndCommit(ctx, tmp, "base commit", false)
	baseRes := runner.Run(ctx, tmp, []string{"rev-parse", "HEAD"}, true)
	baseSha := string(baseRes.StdOut)

	svc.CreateBranch(ctx, tmp, "feature/x", "main", true)
	_ = os.WriteFile(filepath.Join(tmp, "b.txt"), []byte("feat\n"), 0o644)
	svc.StageAllAndCommit(ctx, tmp, "feature commit", false)

	svc.Checkout(ctx, tmp, "main")
	_ = os.WriteFile(filepath.Join(tmp, "c.txt"), []byte("main\n"), 0o644)
	svc.StageAllAndCommit(ctx, tmp, "main commit", false)

	mergeRes := svc.MergeBranch(ctx, tmp, "feature/x", true)
	if !mergeRes.Ok {
		t.Fatalf("merge failed: %s", mergeRes.Message)
	}

	plan, err := svc.PrepareInteractiveRebase(ctx, tmp, baseSha)
	if err != nil {
		t.Fatalf("PrepareInteractiveRebase failed: %v", err)
	}
	if !plan.ContainsMerge {
		t.Errorf("expected ContainsMerge=true when range includes a merge commit")
	}
	for _, e := range plan.Entries {
		if e.Subject == "Merge branch 'feature/x'" {
			t.Errorf("merge commit should not be included in rebase todo entries")
		}
	}
	if len(plan.Entries) != 2 {
		t.Errorf("expected 2 non-merge commits in rebase plan, got %d", len(plan.Entries))
	}
}
