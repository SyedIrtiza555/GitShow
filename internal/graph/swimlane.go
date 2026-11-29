package graph

import (
	"regexp"
	"sort"
	"strings"

	"gitgraph/internal/models"
)

var (
	mergeBranchRe = regexp.MustCompile(`(?i)merge\s+(?:remote-tracking\s+)?branch\s+['"]([^'"]+)['"]`)
	mergePRRe     = regexp.MustCompile(`(?i)merge\s+pull\s+request\s+#\d+\s+from\s+[^\s/]+/([^\s]+)`)
	semverRefRe   = regexp.MustCompile(`(?i)^v?\d+\.\d+(?:\.\d+)*`)
)

const maxSubLanesPerRole = 4

// ClassifyBranchRole maps any local or remote Git branch name to its Git-Flow swimlane role.
func ClassifyBranchRole(rawBranch string) models.SwimlaneRole {
	clean := strings.TrimSpace(rawBranch)
	clean = strings.TrimPrefix(clean, "refs/heads/")
	clean = strings.TrimPrefix(clean, "refs/remotes/")
	if strings.HasPrefix(clean, "origin/") {
		clean = strings.TrimPrefix(clean, "origin/")
	} else if strings.HasPrefix(clean, "upstream/") {
		clean = strings.TrimPrefix(clean, "upstream/")
	}

	lower := strings.ToLower(clean)
	switch lower {
	case "main", "master", "trunk", "prod", "production":
		return models.RoleProduction
	case "develop", "dev", "development", "integration", "next":
		return models.RoleDevelop
	}

	switch {
	case strings.HasPrefix(lower, "release/") || strings.HasPrefix(lower, "release-") ||
		strings.HasPrefix(lower, "rel/") || strings.HasPrefix(lower, "rc/") ||
		semverRefRe.MatchString(lower):
		return models.RoleRelease
	case strings.HasPrefix(lower, "hotfix/") || strings.HasPrefix(lower, "hotfix-") ||
		strings.HasPrefix(lower, "fix/") || strings.HasPrefix(lower, "bugfix/") ||
		strings.HasPrefix(lower, "patch/"):
		return models.RoleHotfix
	default:
		return models.RoleFeature
	}
}

type swimlaneChain struct {
	role    models.SwimlaneRole
	label   string
	rows    []int
	minRow  int
	maxRow  int
	subLane int
}

// ComputeSwimlanes assigns every CommitNode in the snapshot to a Vincent Driessen Git-Flow swimlane
// and computes non-overlapping sub-lanes when concurrent feature/release/hotfix branches overlap in time.
func (e *LayoutEngine) ComputeSwimlanes(
	commits []models.CommitNode,
	branches []models.BranchHealthItem,
) []models.SwimlaneColumn {
	prodTitle := "main"
	for _, b := range branches {
		if strings.EqualFold(b.LocalName, "master") {
			prodTitle = "master"
			break
		}
	}
	for _, c := range commits {
		for _, badge := range c.Badges {
			if badge.Label == "master" || badge.Label == "origin/master" {
				prodTitle = "master"
				break
			}
		}
	}

	roleBranches := map[models.SwimlaneRole][]string{
		models.RoleFeature:    {},
		models.RoleDevelop:    {},
		models.RoleRelease:    {},
		models.RoleHotfix:     {},
		models.RoleProduction: {},
		models.RoleStash:      {},
	}
	seenBranch := make(map[string]struct{})
	for i := range branches {
		role := ClassifyBranchRole(branches[i].LocalName)
		branches[i].SwimlaneRole = role
		key := string(role) + ":" + strings.ToLower(branches[i].LocalName)
		if _, exists := seenBranch[key]; !exists {
			seenBranch[key] = struct{}{}
			roleBranches[role] = append(roleBranches[role], branches[i].LocalName)
		}
	}

	baseColumns := func(subCounts map[models.SwimlaneRole]int, commitCounts map[models.SwimlaneRole]int) []models.SwimlaneColumn {
		ensureMin := func(n int) int {
			if n < 1 {
				return 1
			}
			return n
		}
		cols := []models.SwimlaneColumn{
			{
				ID:            "col-feature",
				Role:          models.RoleFeature,
				Title:         "feature branches",
				Subtitle:      "Active & merged work",
				ColorHex:      "#EC4899",
				SubLaneCount:  ensureMin(subCounts[models.RoleFeature]),
				CommitCount:   commitCounts[models.RoleFeature],
				BranchNames:   roleBranches[models.RoleFeature],
				DefaultPrefix: "feature/",
			},
			{
				ID:            "col-develop",
				Role:          models.RoleDevelop,
				Title:         "develop",
				Subtitle:      "Integration spine",
				ColorHex:      "#F59E0B",
				SubLaneCount:  ensureMin(subCounts[models.RoleDevelop]),
				CommitCount:   commitCounts[models.RoleDevelop],
				BranchNames:   roleBranches[models.RoleDevelop],
				DefaultPrefix: "develop",
			},
			{
				ID:            "col-release",
				Role:          models.RoleRelease,
				Title:         "release branches",
				Subtitle:      "Release prep & QA",
				ColorHex:      "#10B981",
				SubLaneCount:  ensureMin(subCounts[models.RoleRelease]),
				CommitCount:   commitCounts[models.RoleRelease],
				BranchNames:   roleBranches[models.RoleRelease],
				DefaultPrefix: "release/",
			},
			{
				ID:            "col-hotfix",
				Role:          models.RoleHotfix,
				Title:         "hotfixes",
				Subtitle:      "Urgent prod fixes",
				ColorHex:      "#EF4444",
				SubLaneCount:  ensureMin(subCounts[models.RoleHotfix]),
				CommitCount:   commitCounts[models.RoleHotfix],
				BranchNames:   roleBranches[models.RoleHotfix],
				DefaultPrefix: "hotfix/",
			},
			{
				ID:            "col-production",
				Role:          models.RoleProduction,
				Title:         prodTitle,
				Subtitle:      "Production releases",
				ColorHex:      "#0EA5E9",
				SubLaneCount:  ensureMin(subCounts[models.RoleProduction]),
				CommitCount:   commitCounts[models.RoleProduction],
				BranchNames:   roleBranches[models.RoleProduction],
				DefaultPrefix: prodTitle,
			},
		}
		if commitCounts[models.RoleStash] > 0 {
			cols = append(cols, models.SwimlaneColumn{
				ID:            "col-stash",
				Role:          models.RoleStash,
				Title:         "stashes",
				Subtitle:      "Saved WIP shelves",
				ColorHex:      "#8B5CF6",
				SubLaneCount:  ensureMin(subCounts[models.RoleStash]),
				CommitCount:   commitCounts[models.RoleStash],
				BranchNames:   roleBranches[models.RoleStash],
				DefaultPrefix: "",
			})
		}
		return cols
	}

	if len(commits) == 0 {
		return baseColumns(map[models.SwimlaneRole]int{}, map[models.SwimlaneRole]int{})
	}

	hashToRow := make(map[string]int, len(commits))
	for i := range commits {
		hashToRow[commits[i].Hash] = i
	}

	claimed := make([]bool, len(commits))
	var chains []*swimlaneChain

	// 1. Claim Stash nodes immediately
	for i := range commits {
		if commits[i].IsStash {
			claimed[i] = true
			chains = append(chains, &swimlaneChain{
				role:   models.RoleStash,
				label:  commits[i].StashSelector,
				rows:   []int{i},
				minRow: i,
				maxRow: i,
			})
		}
	}

	type branchSeed struct {
		name     string
		role     models.SwimlaneRole
		startRow int
		priority int
	}
	var seeds []branchSeed

	rolePriority := func(r models.SwimlaneRole) int {
		switch r {
		case models.RoleProduction:
			return 0
		case models.RoleDevelop:
			return 1
		case models.RoleRelease:
			return 2
		case models.RoleHotfix:
			return 3
		default:
			return 4
		}
	}

	seenSeed := make(map[string]struct{})
	addSeed := func(name string, sha string) {
		row, ok := hashToRow[sha]
		if !ok || commits[row].IsStash {
			return
		}
		role := ClassifyBranchRole(name)
		key := string(role) + ":" + strings.ToLower(name)
		if _, dup := seenSeed[key]; dup {
			return
		}
		seenSeed[key] = struct{}{}
		seeds = append(seeds, branchSeed{
			name:     name,
			role:     role,
			startRow: row,
			priority: rolePriority(role),
		})
	}

	for _, b := range branches {
		addSeed(b.LocalName, b.FullSha)
	}
	for i := range commits {
		for _, badge := range commits[i].Badges {
			if badge.Kind == models.RefLocalBranch || badge.Kind == models.RefRemoteBranch {
				addSeed(badge.Label, commits[i].Hash)
			}
		}
	}

	sort.SliceStable(seeds, func(i, j int) bool {
		if seeds[i].priority != seeds[j].priority {
			return seeds[i].priority < seeds[j].priority
		}
		return seeds[i].startRow < seeds[j].startRow
	})

	walkFirstParent := func(startRow int, role models.SwimlaneRole, label string) {
		if startRow < 0 || startRow >= len(commits) || claimed[startRow] {
			return
		}
		var rows []int
		cur := startRow
		for cur >= 0 && cur < len(commits) && !claimed[cur] {
			claimed[cur] = true
			rows = append(rows, cur)
			if len(commits[cur].ParentHashes) == 0 {
				break
			}
			nextRow, ok := hashToRow[commits[cur].ParentHashes[0]]
			if !ok {
				break
			}
			cur = nextRow
		}
		if len(rows) > 0 {
			minR, maxR := rows[0], rows[0]
			for _, r := range rows {
				if r < minR {
					minR = r
				}
				if r > maxR {
					maxR = r
				}
			}
			chains = append(chains, &swimlaneChain{
				role:   role,
				label:  label,
				rows:   rows,
				minRow: minR,
				maxRow: maxR,
			})
		}
	}

	// 2. Walk active local/remote branch spines in Git-Flow priority order
	for _, seed := range seeds {
		walkFirstParent(seed.startRow, seed.role, seed.name)
	}

	hasDevelop := len(roleBranches[models.RoleDevelop]) > 0
	for _, ch := range chains {
		if ch.role == models.RoleDevelop {
			hasDevelop = true
			break
		}
	}

	// Map already-claimed rows to their role so merge parents can inspect their merge target
	rowRole := make(map[int]models.SwimlaneRole, len(commits))
	syncRowRoles := func() {
		for _, ch := range chains {
			for _, r := range ch.rows {
				rowRole[r] = ch.role
			}
		}
	}
	syncRowRoles()

	// 3. Walk historical merged branches (second+ parents of merge commits)
	for i := range commits {
		if len(commits[i].ParentHashes) < 2 {
			continue
		}
		targetRole := rowRole[i]
		for pIdx := 1; pIdx < len(commits[i].ParentHashes); pIdx++ {
			pRow, ok := hashToRow[commits[i].ParentHashes[pIdx]]
			if !ok || claimed[pRow] {
				continue
			}
			inferredRole, inferredLabel := inferMergedBranchRole(commits[i], targetRole, hasDevelop)
			walkFirstParent(pRow, inferredRole, inferredLabel)
			syncRowRoles()
		}
	}

	// 4. Claim any remaining detached or orphan commits
	hasProdChain := false
	for _, ch := range chains {
		if ch.role == models.RoleProduction {
			hasProdChain = true
			break
		}
	}
	for i := range commits {
		if !claimed[i] {
			fallbackRole := models.RoleFeature
			fallbackLabel := "detached"
			if !hasProdChain {
				fallbackRole = models.RoleProduction
				fallbackLabel = prodTitle
				hasProdChain = true
			}
			walkFirstParent(i, fallbackRole, fallbackLabel)
		}
	}

	// 5. Pack overlapping chains within each role into sub-lanes
	chainsByRole := make(map[models.SwimlaneRole][]*swimlaneChain)
	for _, ch := range chains {
		chainsByRole[ch.role] = append(chainsByRole[ch.role], ch)
	}

	subCounts := make(map[models.SwimlaneRole]int)
	commitCounts := make(map[models.SwimlaneRole]int)

	for role, list := range chainsByRole {
		sort.SliceStable(list, func(i, j int) bool {
			if list[i].minRow != list[j].minRow {
				return list[i].minRow < list[j].minRow
			}
			return len(list[i].rows) > len(list[j].rows)
		})

		if role == models.RoleProduction || role == models.RoleDevelop {
			subCounts[role] = 1
			for _, ch := range list {
				ch.subLane = 0
				commitCounts[role] += len(ch.rows)
			}
			continue
		}

		subEndRows := make([]int, 0, 4)
		for _, ch := range list {
			commitCounts[role] += len(ch.rows)
			assigned := -1
			for sIdx, lastEnd := range subEndRows {
				if ch.minRow > lastEnd+1 {
					assigned = sIdx
					subEndRows[sIdx] = ch.maxRow
					break
				}
			}
			if assigned == -1 {
				if len(subEndRows) < maxSubLanesPerRole {
					assigned = len(subEndRows)
					subEndRows = append(subEndRows, ch.maxRow)
				} else {
					bestIdx := 0
					for sIdx := 1; sIdx < len(subEndRows); sIdx++ {
						if subEndRows[sIdx] < subEndRows[bestIdx] {
							bestIdx = sIdx
						}
					}
					assigned = bestIdx
					if ch.maxRow > subEndRows[bestIdx] {
						subEndRows[bestIdx] = ch.maxRow
					}
				}
			}
			ch.subLane = assigned
		}
		subCounts[role] = len(subEndRows)
	}

	colIDForRole := func(r models.SwimlaneRole) string {
		switch r {
		case models.RoleFeature:
			return "col-feature"
		case models.RoleDevelop:
			return "col-develop"
		case models.RoleRelease:
			return "col-release"
		case models.RoleHotfix:
			return "col-hotfix"
		case models.RoleStash:
			return "col-stash"
		default:
			return "col-production"
		}
	}

	for _, ch := range chains {
		colID := colIDForRole(ch.role)
		for _, r := range ch.rows {
			commits[r].SwimlaneRole = ch.role
			commits[r].SwimlaneColumnID = colID
			commits[r].SwimlaneSubLane = ch.subLane
			commits[r].SwimlaneBranchLabel = ch.label
		}
	}

	return baseColumns(subCounts, commitCounts)
}

func inferMergedBranchRole(
	mergeCommit models.CommitNode,
	targetRole models.SwimlaneRole,
	hasDevelop bool,
) (models.SwimlaneRole, string) {
	subj := strings.TrimSpace(mergeCommit.Subject)

	if m := mergeBranchRe.FindStringSubmatch(subj); len(m) > 1 {
		branchName := m[1]
		return ClassifyBranchRole(branchName), branchName
	}
	if m := mergePRRe.FindStringSubmatch(subj); len(m) > 1 {
		branchName := m[1]
		return ClassifyBranchRole(branchName), branchName
	}

	lower := strings.ToLower(subj)
	switch {
	case strings.Contains(lower, "hotfix") || strings.Contains(lower, "urgent fix"):
		return models.RoleHotfix, "hotfix"
	case strings.Contains(lower, "release"):
		return models.RoleRelease, "release"
	}

	if targetRole == models.RoleProduction && hasDevelop {
		for _, b := range mergeCommit.Badges {
			if b.Kind == models.RefTag {
				return models.RoleRelease, "release/" + b.Label
			}
		}
	}

	return models.RoleFeature, "feature"
}
