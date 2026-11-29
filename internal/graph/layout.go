package graph

import (
	"math"

	"gitgraph/internal/models"
)

const (
	LaneSpacing = 18.0
	LeftMargin  = 16.0
	RightMargin = 14.0
	PaletteSize = 8
)

type LayoutEngine struct{}

func NewLayoutEngine() *LayoutEngine {
	return &LayoutEngine{}
}

func GetLaneX(lane int) float64 {
	return LeftMargin + float64(lane)*LaneSpacing
}

func (e *LayoutEngine) ComputeLayout(commits []models.CommitNode) float64 {
	if len(commits) == 0 {
		return 48.0
	}

	activeLanes := make([]string, 0, 8)
	laneColors := make([]int, 0, 8)
	laneDashed := make([]bool, 0, 8)
	nextColor := 1
	maxObservedLanes := 1

	for row := range commits {
		commit := &commits[row]
		commit.RowIndex = row

		enteringHashes := append([]string(nil), activeLanes...)
		enteringColors := append([]int(nil), laneColors...)
		enteringDashed := append([]bool(nil), laneDashed...)
		closedThisRow := make(map[int]struct{})
		rails := make([]models.RailSegment, 0, len(activeLanes)+1)
		connectors := make([]models.CurveConnector, 0, 2)

		matchingLanes := make([]int, 0, 2)
		for i, h := range activeLanes {
			if h != "" && h == commit.Hash {
				matchingLanes = append(matchingLanes, i)
			}
		}

		var nodeLane int
		var nodeColor int
		var hasTopRailOnNodeLane bool
		var topRailDashed bool

		if len(matchingLanes) > 0 {
			primaryIdx := 0
			for idx, ln := range matchingLanes {
				if !laneDashed[ln] {
					primaryIdx = idx
					break
				}
			}
			nodeLane = matchingLanes[primaryIdx]
			nodeColor = laneColors[nodeLane]
			hasTopRailOnNodeLane = true
			topRailDashed = laneDashed[nodeLane]

			for idx, extraLane := range matchingLanes {
				if idx == primaryIdx {
					continue
				}
				connectors = append(connectors, models.CurveConnector{
					FromLane:   extraLane,
					ToLane:     nodeLane,
					ColorIndex: laneColors[extraLane],
					Direction:  models.ConvergeFromTop,
					IsDashed:   laneDashed[extraLane],
				})
				activeLanes[extraLane] = ""
				laneDashed[extraLane] = false
				closedThisRow[extraLane] = struct{}{}
			}
		} else {
			preferredColor := chooseInitialColor(commit, activeLanes, &nextColor)
			nodeLane = allocateLane(&activeLanes, &laneColors, &laneDashed, closedThisRow, preferredColor, commit.IsStash)
			nodeColor = laneColors[nodeLane]
			hasTopRailOnNodeLane = false
		}

		for lane := 0; lane < len(enteringHashes); lane++ {
			if lane == nodeLane {
				continue
			}
			h := enteringHashes[lane]
			if h == "" || h == commit.Hash {
				continue
			}
			rails = append(rails, models.RailSegment{
				Lane:       lane,
				ColorIndex: enteringColors[lane],
				TopHalf:    true,
				BottomHalf: true,
				IsDashed:   enteringDashed[lane],
			})
		}

		hasBottomRailOnNodeLane := false
		bottomRailDashed := commit.IsStash
		if len(commit.ParentHashes) == 0 {
			activeLanes[nodeLane] = ""
			laneDashed[nodeLane] = false
			closedThisRow[nodeLane] = struct{}{}
		} else {
			firstParent := commit.ParentHashes[0]
			existingFirstParentLane := findLane(activeLanes, firstParent, nodeLane)

			if existingFirstParentLane >= 0 {
				connectors = append(connectors, models.CurveConnector{
					FromLane:   nodeLane,
					ToLane:     existingFirstParentLane,
					ColorIndex: nodeColor,
					Direction:  models.MergeToBottom,
					IsDashed:   commit.IsStash,
				})
				activeLanes[nodeLane] = ""
				laneDashed[nodeLane] = false
				closedThisRow[nodeLane] = struct{}{}
			} else {
				activeLanes[nodeLane] = firstParent
				laneDashed[nodeLane] = commit.IsStash
				hasBottomRailOnNodeLane = true
			}

			for pIdx := 1; pIdx < len(commit.ParentHashes); pIdx++ {
				mergeParent := commit.ParentHashes[pIdx]
				existingMergeLane := findLane(activeLanes, mergeParent, -1)

				if existingMergeLane >= 0 {
					connectors = append(connectors, models.CurveConnector{
						FromLane:   nodeLane,
						ToLane:     existingMergeLane,
						ColorIndex: laneColors[existingMergeLane],
						Direction:  models.MergeToBottom,
						IsDashed:   commit.IsStash,
					})
				} else {
					mergeColor := nextRotatingColor(&nextColor)
					newMergeLane := allocateLane(&activeLanes, &laneColors, &laneDashed, closedThisRow, mergeColor, commit.IsStash)
					activeLanes[newMergeLane] = mergeParent
					connectors = append(connectors, models.CurveConnector{
						FromLane:   nodeLane,
						ToLane:     newMergeLane,
						ColorIndex: mergeColor,
						Direction:  models.MergeToBottom,
						IsDashed:   commit.IsStash,
					})
				}
			}
		}

		if hasTopRailOnNodeLane && hasBottomRailOnNodeLane && topRailDashed != bottomRailDashed {
			rails = append(rails,
				models.RailSegment{Lane: nodeLane, ColorIndex: nodeColor, TopHalf: true, BottomHalf: false, IsDashed: topRailDashed},
				models.RailSegment{Lane: nodeLane, ColorIndex: nodeColor, TopHalf: false, BottomHalf: true, IsDashed: bottomRailDashed},
			)
		} else if hasTopRailOnNodeLane || hasBottomRailOnNodeLane {
			isDashed := bottomRailDashed
			if hasTopRailOnNodeLane && !hasBottomRailOnNodeLane {
				isDashed = topRailDashed
			}
			rails = append(rails, models.RailSegment{
				Lane:       nodeLane,
				ColorIndex: nodeColor,
				TopHalf:    hasTopRailOnNodeLane,
				BottomHalf: hasBottomRailOnNodeLane,
				IsDashed:   isDashed,
			})
		}

		trimTrailingEmptyLanes(&activeLanes, &laneColors, &laneDashed)

		maxLaneInRow := nodeLane
		for _, r := range rails {
			if r.Lane > maxLaneInRow {
				maxLaneInRow = r.Lane
			}
		}
		for _, c := range connectors {
			if c.FromLane > maxLaneInRow {
				maxLaneInRow = c.FromLane
			}
			if c.ToLane > maxLaneInRow {
				maxLaneInRow = c.ToLane
			}
		}

		span := maxLaneInRow + 1
		if span > maxObservedLanes {
			maxObservedLanes = span
		}

		commit.NodeLane = nodeLane
		commit.NodeColorIndex = nodeColor
		commit.LaneSpan = span
		commit.Rails = rails
		commit.Connectors = connectors
	}

	baselineLanes := maxObservedLanes
	if baselineLanes > 9 {
		baselineLanes = 9
	}
	baselineWidth := math.Max(46.0, LeftMargin+RightMargin+float64(baselineLanes-1)*LaneSpacing+14.0)

	for i := range commits {
		rowNeeded := LeftMargin + RightMargin + float64(commits[i].LaneSpan-1)*LaneSpacing + 14.0
		commits[i].GraphColumnWidth = math.Max(baselineWidth, rowNeeded)
	}

	return LeftMargin + RightMargin + float64(maxObservedLanes-1)*LaneSpacing + 14.0
}

func findLane(lanes []string, hash string, excludeLane int) int {
	for i, h := range lanes {
		if i == excludeLane {
			continue
		}
		if h != "" && h == hash {
			return i
		}
	}
	return -1
}

func allocateLane(activeLanes *[]string, laneColors *[]int, laneDashed *[]bool, closedThisRow map[int]struct{}, colorIndex int, dashed bool) int {
	lanes := *activeLanes
	colors := *laneColors
	dash := *laneDashed
	for i, h := range lanes {
		if _, closed := closedThisRow[i]; !closed && h == "" {
			colors[i] = colorIndex
			dash[i] = dashed
			return i
		}
	}
	*activeLanes = append(lanes, "")
	*laneColors = append(colors, colorIndex)
	*laneDashed = append(dash, dashed)
	return len(*activeLanes) - 1
}

func chooseInitialColor(commit *models.CommitNode, activeLanes []string, nextColor *int) int {
	if commit.IsStash {
		return 3
	}
	for _, b := range commit.Badges {
		switch b.Label {
		case "main", "master", "trunk", "origin/main", "origin/master":
			return 0
		}
	}
	allEmpty := true
	for _, h := range activeLanes {
		if h != "" {
			allEmpty = false
			break
		}
	}
	if allEmpty {
		return 0
	}
	return nextRotatingColor(nextColor)
}

func nextRotatingColor(nextColor *int) int {
	c := (*nextColor % (PaletteSize - 1)) + 1
	*nextColor++
	return c
}

func trimTrailingEmptyLanes(activeLanes *[]string, laneColors *[]int, laneDashed *[]bool) {
	lanes := *activeLanes
	colors := *laneColors
	dash := *laneDashed
	for len(lanes) > 0 && lanes[len(lanes)-1] == "" {
		lanes = lanes[:len(lanes)-1]
		colors = colors[:len(colors)-1]
		dash = dash[:len(dash)-1]
	}
	*activeLanes = lanes
	*laneColors = colors
	*laneDashed = dash
}
