package graph

import (
	"testing"

	"gitgraph/internal/models"
)

func TestClassifyBranchRole(t *testing.T) {
	cases := []struct {
		name string
		want models.SwimlaneRole
	}{
		{"main", models.RoleProduction},
		{"origin/master", models.RoleProduction},
		{"develop", models.RoleDevelop},
		{"origin/dev", models.RoleDevelop},
		{"release/1.0", models.RoleRelease},
		{"v2.1.0", models.RoleRelease},
		{"hotfix/0.2", models.RoleHotfix},
		{"fix/auth-crash", models.RoleHotfix},
		{"feature/glass-dock", models.RoleFeature},
		{"feat/swimlanes", models.RoleFeature},
	}

	for _, tc := range cases {
		got := ClassifyBranchRole(tc.name)
		if got != tc.want {
			t.Errorf("ClassifyBranchRole(%q) = %q, want %q", tc.name, got, tc.want)
		}
	}
}

func TestComputeSwimlanesGitFlowTopology(t *testing.T) {
	// Simulate a classic Git-Flow DAG matching Vincent Driessen's diagram:
	// c0 (Tag 0.1 on master)
	// c1 (develop branched from c0)
	// c2 (hotfix/0.2 branched from c0)
	// c3 (Tag 0.2 merge of hotfix/0.2 into master)
	// c4 (feature/future branched from c1)
	// c5 (release/1.0 branched from c1)
	// c6 (Tag 1.0 merge of release/1.0 into master)
	commits := []models.CommitNode{
		{
			Hash:         "c6",
			ShortHash:    "c6",
			ParentHashes: []string{"c3", "c5"},
			Subject:      "Merge branch 'release/1.0' into master",
			Badges: []models.RefBadge{
				{Kind: models.RefLocalBranch, Label: "master"},
				{Kind: models.RefTag, Label: "1.0"},
			},
		},
		{
			Hash:         "c5",
			ShortHash:    "c5",
			ParentHashes: []string{"c1"},
			Subject:      "Start release 1.0",
		},
		{
			Hash:         "c4",
			ShortHash:    "c4",
			ParentHashes: []string{"c1"},
			Subject:      "Feature for future release",
			Badges:       []models.RefBadge{{Kind: models.RefLocalBranch, Label: "feature/future"}},
		},
		{
			Hash:         "c3",
			ShortHash:    "c3",
			ParentHashes: []string{"c0", "c2"},
			Subject:      "Merge branch 'hotfix/0.2' into master",
			Badges:       []models.RefBadge{{Kind: models.RefTag, Label: "0.2"}},
		},
		{
			Hash:         "c2",
			ShortHash:    "c2",
			ParentHashes: []string{"c0"},
			Subject:      "Severe bug fixed for production: hotfix 0.2",
		},
		{
			Hash:         "c1",
			ShortHash:    "c1",
			ParentHashes: []string{"c0"},
			Subject:      "Initialize develop spine",
			Badges:       []models.RefBadge{{Kind: models.RefLocalBranch, Label: "develop"}},
		},
		{
			Hash:         "c0",
			ShortHash:    "c0",
			ParentHashes: []string{},
			Subject:      "Initial release",
			Badges:       []models.RefBadge{{Kind: models.RefTag, Label: "0.1"}},
		},
	}

	branches := []models.BranchHealthItem{
		{LocalName: "master", FullSha: "c6"},
		{LocalName: "develop", FullSha: "c1"},
		{LocalName: "feature/future", FullSha: "c4"},
	}

	engine := NewLayoutEngine()
	engine.ComputeLayout(commits)
	cols := engine.ComputeSwimlanes(commits, branches)

	if len(cols) != 5 {
		t.Fatalf("expected 5 canonical Git-Flow columns, got %d", len(cols))
	}
	if cols[4].Title != "master" {
		t.Errorf("expected production column title 'master', got %q", cols[4].Title)
	}

	roleByHash := map[string]models.SwimlaneRole{}
	for _, c := range commits {
		roleByHash[c.Hash] = c.SwimlaneRole
	}

	expected := map[string]models.SwimlaneRole{
		"c6": models.RoleProduction,
		"c3": models.RoleProduction,
		"c0": models.RoleProduction,
		"c1": models.RoleDevelop,
		"c5": models.RoleRelease,
		"c2": models.RoleHotfix,
		"c4": models.RoleFeature,
	}

	for h, want := range expected {
		if roleByHash[h] != want {
			t.Errorf("commit %s assigned role %q, want %q", h, roleByHash[h], want)
		}
	}
}
