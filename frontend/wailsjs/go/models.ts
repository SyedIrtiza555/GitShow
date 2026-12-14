export namespace agents {
	
	export class DuplicateGroup {
	    canonicalKey: string;
	    category: string;
	    count: number;
	    paths: string[];
	
	    static createFrom(source: any = {}) {
	        return new DuplicateGroup(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.canonicalKey = source["canonicalKey"];
	        this.category = source["category"];
	        this.count = source["count"];
	        this.paths = source["paths"];
	    }
	}
	export class SpecItem {
	    id: string;
	    category: string;
	    name: string;
	    path: string;
	    itemType: string;
	    enabled: boolean;
	    readOnly: boolean;
	    isJunction: boolean;
	    linkTarget?: string;
	    sizeBytes: number;
	    tokenEstimate: number;
	    healthStatus: string;
	    healthNote: string;
	    summarySnippet: string;
	
	    static createFrom(source: any = {}) {
	        return new SpecItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.category = source["category"];
	        this.name = source["name"];
	        this.path = source["path"];
	        this.itemType = source["itemType"];
	        this.enabled = source["enabled"];
	        this.readOnly = source["readOnly"];
	        this.isJunction = source["isJunction"];
	        this.linkTarget = source["linkTarget"];
	        this.sizeBytes = source["sizeBytes"];
	        this.tokenEstimate = source["tokenEstimate"];
	        this.healthStatus = source["healthStatus"];
	        this.healthNote = source["healthNote"];
	        this.summarySnippet = source["summarySnippet"];
	    }
	}
	export class AgentProfile {
	    agentId: string;
	    displayName: string;
	    badge: string;
	    accentColor: string;
	    primaryRoot: string;
	    rootPaths: string[];
	    installed: boolean;
	    totalItems: number;
	    totalTokens: number;
	    bloatedCount: number;
	    duplicateCount: number;
	    junctionCount: number;
	    counts: Record<string, number>;
	    items: SpecItem[];
	    duplicateGroups: DuplicateGroup[];
	
	    static createFrom(source: any = {}) {
	        return new AgentProfile(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.agentId = source["agentId"];
	        this.displayName = source["displayName"];
	        this.badge = source["badge"];
	        this.accentColor = source["accentColor"];
	        this.primaryRoot = source["primaryRoot"];
	        this.rootPaths = source["rootPaths"];
	        this.installed = source["installed"];
	        this.totalItems = source["totalItems"];
	        this.totalTokens = source["totalTokens"];
	        this.bloatedCount = source["bloatedCount"];
	        this.duplicateCount = source["duplicateCount"];
	        this.junctionCount = source["junctionCount"];
	        this.counts = source["counts"];
	        this.items = this.convertValues(source["items"], SpecItem);
	        this.duplicateGroups = this.convertValues(source["duplicateGroups"], DuplicateGroup);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class JunctionTargetResult {
	    agentId: string;
	    targetPath: string;
	    status: string;
	    backupPath?: string;
	    message: string;
	
	    static createFrom(source: any = {}) {
	        return new JunctionTargetResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.agentId = source["agentId"];
	        this.targetPath = source["targetPath"];
	        this.status = source["status"];
	        this.backupPath = source["backupPath"];
	        this.message = source["message"];
	    }
	}
	export class JunctionSyncResult {
	    ok: boolean;
	    sourceDir: string;
	    skillName: string;
	    dryRun: boolean;
	    results: JunctionTargetResult[];
	    summary: string;
	
	    static createFrom(source: any = {}) {
	        return new JunctionSyncResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.ok = source["ok"];
	        this.sourceDir = source["sourceDir"];
	        this.skillName = source["skillName"];
	        this.dryRun = source["dryRun"];
	        this.results = this.convertValues(source["results"], JunctionTargetResult);
	        this.summary = source["summary"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	

}

export namespace assistant {
	
	export class ChatMessage {
	    role: string;
	    content: string;
	
	    static createFrom(source: any = {}) {
	        return new ChatMessage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.role = source["role"];
	        this.content = source["content"];
	    }
	}
	export class HandoffPlan {
	    title: string;
	    gate: string;
	    targetSpecs: string[];
	    kept: string[];
	    cut: string[];
	    safetyFloor: string[];
	    filesToRead: string[];
	    mountedIn: string[];
	    handoffPrompt: string;
	
	    static createFrom(source: any = {}) {
	        return new HandoffPlan(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.title = source["title"];
	        this.gate = source["gate"];
	        this.targetSpecs = source["targetSpecs"];
	        this.kept = source["kept"];
	        this.cut = source["cut"];
	        this.safetyFloor = source["safetyFloor"];
	        this.filesToRead = source["filesToRead"];
	        this.mountedIn = source["mountedIn"];
	        this.handoffPrompt = source["handoffPrompt"];
	    }
	}
	export class ModelOption {
	    id: string;
	    label: string;
	
	    static createFrom(source: any = {}) {
	        return new ModelOption(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.label = source["label"];
	    }
	}
	export class ProviderConfig {
	    provider: string;
	    apiKey: string;
	    baseUrl: string;
	    model: string;
	    swarmMode: boolean;
	
	    static createFrom(source: any = {}) {
	        return new ProviderConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.provider = source["provider"];
	        this.apiKey = source["apiKey"];
	        this.baseUrl = source["baseUrl"];
	        this.model = source["model"];
	        this.swarmMode = source["swarmMode"];
	    }
	}
	export class SwarmStageEvent {
	    stageId: string;
	    label: string;
	    role: string;
	    status: string;
	    tokensEst: number;
	    summary: string;
	
	    static createFrom(source: any = {}) {
	        return new SwarmStageEvent(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.stageId = source["stageId"];
	        this.label = source["label"];
	        this.role = source["role"];
	        this.status = source["status"];
	        this.tokensEst = source["tokensEst"];
	        this.summary = source["summary"];
	    }
	}
	export class TurnRequest {
	    repoPath: string;
	    activeWorkspace: string;
	    activeSpecId: string;
	    attachedSpecPath: string;
	    prompt: string;
	    messages: ChatMessage[];
	    swarmPlan: boolean;
	
	    static createFrom(source: any = {}) {
	        return new TurnRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.repoPath = source["repoPath"];
	        this.activeWorkspace = source["activeWorkspace"];
	        this.activeSpecId = source["activeSpecId"];
	        this.attachedSpecPath = source["attachedSpecPath"];
	        this.prompt = source["prompt"];
	        this.messages = this.convertValues(source["messages"], ChatMessage);
	        this.swarmPlan = source["swarmPlan"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class TurnResponse {
	    reply: string;
	    modelUsed: string;
	    provider: string;
	    contextTokensEst: number;
	    repoTokensEst: number;
	    savingsPercent: number;
	    stages: SwarmStageEvent[];
	    handoff?: HandoffPlan;
	
	    static createFrom(source: any = {}) {
	        return new TurnResponse(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.reply = source["reply"];
	        this.modelUsed = source["modelUsed"];
	        this.provider = source["provider"];
	        this.contextTokensEst = source["contextTokensEst"];
	        this.repoTokensEst = source["repoTokensEst"];
	        this.savingsPercent = source["savingsPercent"];
	        this.stages = this.convertValues(source["stages"], SwarmStageEvent);
	        this.handoff = this.convertValues(source["handoff"], HandoffPlan);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace buffmap {
	
	export class BuffChunk {
	    id: string;
	    capability: string;
	    mountedIn: string[];
	    codeFiles: string[];
	    missingFiles: string[];
	    specAnchor: string;
	    estTokens: number;
	    repoTokens: number;
	    savingsPercent: number;
	
	    static createFrom(source: any = {}) {
	        return new BuffChunk(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.capability = source["capability"];
	        this.mountedIn = source["mountedIn"];
	        this.codeFiles = source["codeFiles"];
	        this.missingFiles = source["missingFiles"];
	        this.specAnchor = source["specAnchor"];
	        this.estTokens = source["estTokens"];
	        this.repoTokens = source["repoTokens"];
	        this.savingsPercent = source["savingsPercent"];
	    }
	}
	export class BuffCoreItem {
	    text: string;
	    done: boolean;
	
	    static createFrom(source: any = {}) {
	        return new BuffCoreItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.text = source["text"];
	        this.done = source["done"];
	    }
	}
	export class BuffDoctorFinding {
	    severity: string;
	    category: string;
	    message: string;
	    targetPath?: string;
	
	    static createFrom(source: any = {}) {
	        return new BuffDoctorFinding(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.severity = source["severity"];
	        this.category = source["category"];
	        this.message = source["message"];
	        this.targetPath = source["targetPath"];
	    }
	}
	export class LatNode {
	    name: string;
	    relPath: string;
	    title: string;
	    links: string[];
	    summary: string;
	    tokenEstimate: number;
	
	    static createFrom(source: any = {}) {
	        return new LatNode(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.relPath = source["relPath"];
	        this.title = source["title"];
	        this.links = source["links"];
	        this.summary = source["summary"];
	        this.tokenEstimate = source["tokenEstimate"];
	    }
	}
	export class BuffWorkspaceDetail {
	    repoPath: string;
	    projectName: string;
	    hasBuff: boolean;
	    hasLat: boolean;
	    gate: string;
	    track: string;
	    branch: string;
	    goal: string;
	    activeSpecs: string[];
	    nextGate: string;
	    coreItems: BuffCoreItem[];
	    coreDone: number;
	    coreTotal: number;
	    safetyFloor: string[];
	    cutList: string[];
	    chunks: BuffChunk[];
	    stateRaw: string;
	    mapRaw: string;
	    archRaw: string;
	    latNodes: LatNode[];
	    latAnchorCount: number;
	    totalRepoFiles: number;
	    totalRepoTokens: number;
	    avgChunkTokens: number;
	    avgSavingsPercent: number;
	    findings: BuffDoctorFinding[];
	
	    static createFrom(source: any = {}) {
	        return new BuffWorkspaceDetail(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.repoPath = source["repoPath"];
	        this.projectName = source["projectName"];
	        this.hasBuff = source["hasBuff"];
	        this.hasLat = source["hasLat"];
	        this.gate = source["gate"];
	        this.track = source["track"];
	        this.branch = source["branch"];
	        this.goal = source["goal"];
	        this.activeSpecs = source["activeSpecs"];
	        this.nextGate = source["nextGate"];
	        this.coreItems = this.convertValues(source["coreItems"], BuffCoreItem);
	        this.coreDone = source["coreDone"];
	        this.coreTotal = source["coreTotal"];
	        this.safetyFloor = source["safetyFloor"];
	        this.cutList = source["cutList"];
	        this.chunks = this.convertValues(source["chunks"], BuffChunk);
	        this.stateRaw = source["stateRaw"];
	        this.mapRaw = source["mapRaw"];
	        this.archRaw = source["archRaw"];
	        this.latNodes = this.convertValues(source["latNodes"], LatNode);
	        this.latAnchorCount = source["latAnchorCount"];
	        this.totalRepoFiles = source["totalRepoFiles"];
	        this.totalRepoTokens = source["totalRepoTokens"];
	        this.avgChunkTokens = source["avgChunkTokens"];
	        this.avgSavingsPercent = source["avgSavingsPercent"];
	        this.findings = this.convertValues(source["findings"], BuffDoctorFinding);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class GlobalBuffProfile {
	    buffHome: string;
	    codingStylePath: string;
	    codingStyle: string;
	    codingHabitsPath: string;
	    codingHabits: string;
	
	    static createFrom(source: any = {}) {
	        return new GlobalBuffProfile(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.buffHome = source["buffHome"];
	        this.codingStylePath = source["codingStylePath"];
	        this.codingStyle = source["codingStyle"];
	        this.codingHabitsPath = source["codingHabitsPath"];
	        this.codingHabits = source["codingHabits"];
	    }
	}

}

export namespace models {
	
	export class ActionResult {
	    ok: boolean;
	    message: string;
	    command: string;
	
	    static createFrom(source: any = {}) {
	        return new ActionResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.ok = source["ok"];
	        this.message = source["message"];
	        this.command = source["command"];
	    }
	}
	export class AppSettings {
	    recentRepositories: string[];
	    commitDepthLimit: number;
	    lastOpenedRepository: string;
	    themeMode: string;
	    defaultGraphMode: string;
	    animationsEnabled: boolean;
	
	    static createFrom(source: any = {}) {
	        return new AppSettings(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.recentRepositories = source["recentRepositories"];
	        this.commitDepthLimit = source["commitDepthLimit"];
	        this.lastOpenedRepository = source["lastOpenedRepository"];
	        this.themeMode = source["themeMode"];
	        this.defaultGraphMode = source["defaultGraphMode"];
	        this.animationsEnabled = source["animationsEnabled"];
	    }
	}
	export class BlameLine {
	    lineNo: number;
	    hash: string;
	    shortHash: string;
	    author: string;
	    dateText: string;
	    summary: string;
	    content: string;
	    isGroupStart: boolean;
	
	    static createFrom(source: any = {}) {
	        return new BlameLine(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.lineNo = source["lineNo"];
	        this.hash = source["hash"];
	        this.shortHash = source["shortHash"];
	        this.author = source["author"];
	        this.dateText = source["dateText"];
	        this.summary = source["summary"];
	        this.content = source["content"];
	        this.isGroupStart = source["isGroupStart"];
	    }
	}
	export class BranchHealthItem {
	    localName: string;
	    upstreamName: string;
	    state: string;
	    aheadCount: number;
	    behindCount: number;
	    isCurrentHead: boolean;
	    shortSha: string;
	    fullSha: string;
	    statusPillText: string;
	    upstreamDisplay: string;
	    swimlaneRole: string;
	
	    static createFrom(source: any = {}) {
	        return new BranchHealthItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.localName = source["localName"];
	        this.upstreamName = source["upstreamName"];
	        this.state = source["state"];
	        this.aheadCount = source["aheadCount"];
	        this.behindCount = source["behindCount"];
	        this.isCurrentHead = source["isCurrentHead"];
	        this.shortSha = source["shortSha"];
	        this.fullSha = source["fullSha"];
	        this.statusPillText = source["statusPillText"];
	        this.upstreamDisplay = source["upstreamDisplay"];
	        this.swimlaneRole = source["swimlaneRole"];
	    }
	}
	export class ChangedFileEntry {
	    statusCode: string;
	    indexStatus: string;
	    worktreeStatus: string;
	    filePath: string;
	    rawPath: string;
	    statusLabel: string;
	    isUntracked: boolean;
	    hasStaged: boolean;
	    hasUnstaged: boolean;
	    isConflicted: boolean;
	
	    static createFrom(source: any = {}) {
	        return new ChangedFileEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.statusCode = source["statusCode"];
	        this.indexStatus = source["indexStatus"];
	        this.worktreeStatus = source["worktreeStatus"];
	        this.filePath = source["filePath"];
	        this.rawPath = source["rawPath"];
	        this.statusLabel = source["statusLabel"];
	        this.isUntracked = source["isUntracked"];
	        this.hasStaged = source["hasStaged"];
	        this.hasUnstaged = source["hasUnstaged"];
	        this.isConflicted = source["isConflicted"];
	    }
	}
	export class CommitFileStat {
	    filePath: string;
	    additions: number;
	    deletions: number;
	    isBinary: boolean;
	    rawSummary: string;
	    changePill: string;
	
	    static createFrom(source: any = {}) {
	        return new CommitFileStat(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filePath = source["filePath"];
	        this.additions = source["additions"];
	        this.deletions = source["deletions"];
	        this.isBinary = source["isBinary"];
	        this.rawSummary = source["rawSummary"];
	        this.changePill = source["changePill"];
	    }
	}
	export class CommitDetails {
	    hash: string;
	    shortHash: string;
	    author: string;
	    dateText: string;
	    fullMessage: string;
	    statSummary: string;
	    files: CommitFileStat[];
	
	    static createFrom(source: any = {}) {
	        return new CommitDetails(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.hash = source["hash"];
	        this.shortHash = source["shortHash"];
	        this.author = source["author"];
	        this.dateText = source["dateText"];
	        this.fullMessage = source["fullMessage"];
	        this.statSummary = source["statSummary"];
	        this.files = this.convertValues(source["files"], CommitFileStat);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class CurveConnector {
	    fromLane: number;
	    toLane: number;
	    colorIndex: number;
	    direction: string;
	    isDashed: boolean;
	
	    static createFrom(source: any = {}) {
	        return new CurveConnector(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.fromLane = source["fromLane"];
	        this.toLane = source["toLane"];
	        this.colorIndex = source["colorIndex"];
	        this.direction = source["direction"];
	        this.isDashed = source["isDashed"];
	    }
	}
	export class RailSegment {
	    lane: number;
	    colorIndex: number;
	    topHalf: boolean;
	    bottomHalf: boolean;
	    isDashed: boolean;
	
	    static createFrom(source: any = {}) {
	        return new RailSegment(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.lane = source["lane"];
	        this.colorIndex = source["colorIndex"];
	        this.topHalf = source["topHalf"];
	        this.bottomHalf = source["bottomHalf"];
	        this.isDashed = source["isDashed"];
	    }
	}
	export class RefBadge {
	    kind: string;
	    label: string;
	    rawRef: string;
	    isDetachedHead: boolean;
	
	    static createFrom(source: any = {}) {
	        return new RefBadge(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.kind = source["kind"];
	        this.label = source["label"];
	        this.rawRef = source["rawRef"];
	        this.isDetachedHead = source["isDetachedHead"];
	    }
	}
	export class CommitNode {
	    hash: string;
	    shortHash: string;
	    parentHashes: string[];
	    subject: string;
	    authorName: string;
	    authorEmail: string;
	    relativeTime: string;
	    isoDate: string;
	    badges: RefBadge[];
	    isHeadCommit: boolean;
	    isMergeCommit: boolean;
	    isStash: boolean;
	    stashSelector: string;
	    isUnpushed: boolean;
	    rowIndex: number;
	    nodeLane: number;
	    nodeColorIndex: number;
	    laneSpan: number;
	    rails: RailSegment[];
	    connectors: CurveConnector[];
	    graphColumnWidth: number;
	    swimlaneRole: string;
	    swimlaneColumnId: string;
	    swimlaneSubLane: number;
	    swimlaneBranchLabel: string;
	
	    static createFrom(source: any = {}) {
	        return new CommitNode(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.hash = source["hash"];
	        this.shortHash = source["shortHash"];
	        this.parentHashes = source["parentHashes"];
	        this.subject = source["subject"];
	        this.authorName = source["authorName"];
	        this.authorEmail = source["authorEmail"];
	        this.relativeTime = source["relativeTime"];
	        this.isoDate = source["isoDate"];
	        this.badges = this.convertValues(source["badges"], RefBadge);
	        this.isHeadCommit = source["isHeadCommit"];
	        this.isMergeCommit = source["isMergeCommit"];
	        this.isStash = source["isStash"];
	        this.stashSelector = source["stashSelector"];
	        this.isUnpushed = source["isUnpushed"];
	        this.rowIndex = source["rowIndex"];
	        this.nodeLane = source["nodeLane"];
	        this.nodeColorIndex = source["nodeColorIndex"];
	        this.laneSpan = source["laneSpan"];
	        this.rails = this.convertValues(source["rails"], RailSegment);
	        this.connectors = this.convertValues(source["connectors"], CurveConnector);
	        this.graphColumnWidth = source["graphColumnWidth"];
	        this.swimlaneRole = source["swimlaneRole"];
	        this.swimlaneColumnId = source["swimlaneColumnId"];
	        this.swimlaneSubLane = source["swimlaneSubLane"];
	        this.swimlaneBranchLabel = source["swimlaneBranchLabel"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ConflictBlock {
	    index: number;
	    startLine: number;
	    oursLines: string[];
	    theirsLines: string[];
	
	    static createFrom(source: any = {}) {
	        return new ConflictBlock(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.index = source["index"];
	        this.startLine = source["startLine"];
	        this.oursLines = source["oursLines"];
	        this.theirsLines = source["theirsLines"];
	    }
	}
	export class ConflictFileDetails {
	    filePath: string;
	    oursLabel: string;
	    theirsLabel: string;
	    oursContent: string;
	    theirsContent: string;
	    workingContent: string;
	    conflictCount: number;
	    blocks: ConflictBlock[];
	
	    static createFrom(source: any = {}) {
	        return new ConflictFileDetails(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filePath = source["filePath"];
	        this.oursLabel = source["oursLabel"];
	        this.theirsLabel = source["theirsLabel"];
	        this.oursContent = source["oursContent"];
	        this.theirsContent = source["theirsContent"];
	        this.workingContent = source["workingContent"];
	        this.conflictCount = source["conflictCount"];
	        this.blocks = this.convertValues(source["blocks"], ConflictBlock);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class DiffHunkLine {
	    index: number;
	    kind: string;
	    prefix: string;
	    content: string;
	    oldLineNo: number;
	    newLineNo: number;
	
	    static createFrom(source: any = {}) {
	        return new DiffHunkLine(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.index = source["index"];
	        this.kind = source["kind"];
	        this.prefix = source["prefix"];
	        this.content = source["content"];
	        this.oldLineNo = source["oldLineNo"];
	        this.newLineNo = source["newLineNo"];
	    }
	}
	export class DiffLineItem {
	    text: string;
	    kind: string;
	
	    static createFrom(source: any = {}) {
	        return new DiffLineItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.text = source["text"];
	        this.kind = source["kind"];
	    }
	}
	export class HeadInfo {
	    isDetached: boolean;
	    isUnborn: boolean;
	    displayName: string;
	    shortSha: string;
	    fullSha: string;
	    badgeText: string;
	
	    static createFrom(source: any = {}) {
	        return new HeadInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.isDetached = source["isDetached"];
	        this.isUnborn = source["isUnborn"];
	        this.displayName = source["displayName"];
	        this.shortSha = source["shortSha"];
	        this.fullSha = source["fullSha"];
	        this.badgeText = source["badgeText"];
	    }
	}
	export class OperationState {
	    kind: string;
	    active: boolean;
	    label: string;
	
	    static createFrom(source: any = {}) {
	        return new OperationState(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.kind = source["kind"];
	        this.active = source["active"];
	        this.label = source["label"];
	    }
	}
	
	export class RebaseTodoEntry {
	    hash: string;
	    shortHash: string;
	    subject: string;
	    message: string;
	    author: string;
	    isPushed: boolean;
	    action: string;
	    newMessage: string;
	
	    static createFrom(source: any = {}) {
	        return new RebaseTodoEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.hash = source["hash"];
	        this.shortHash = source["shortHash"];
	        this.subject = source["subject"];
	        this.message = source["message"];
	        this.author = source["author"];
	        this.isPushed = source["isPushed"];
	        this.action = source["action"];
	        this.newMessage = source["newMessage"];
	    }
	}
	export class RebasePlanInfo {
	    baseSha: string;
	    baseShortSha: string;
	    baseSubject: string;
	    containsMerge: boolean;
	    hasPushed: boolean;
	    entries: RebaseTodoEntry[];
	
	    static createFrom(source: any = {}) {
	        return new RebasePlanInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.baseSha = source["baseSha"];
	        this.baseShortSha = source["baseShortSha"];
	        this.baseSubject = source["baseSubject"];
	        this.containsMerge = source["containsMerge"];
	        this.hasPushed = source["hasPushed"];
	        this.entries = this.convertValues(source["entries"], RebaseTodoEntry);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	export class ReleaseInfo {
	    kind: string;
	    label: string;
	    isMergedIntoDefault?: boolean;
	    detailText: string;
	    mergeBadgeText: string;
	
	    static createFrom(source: any = {}) {
	        return new ReleaseInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.kind = source["kind"];
	        this.label = source["label"];
	        this.isMergedIntoDefault = source["isMergedIntoDefault"];
	        this.detailText = source["detailText"];
	        this.mergeBadgeText = source["mergeBadgeText"];
	    }
	}
	export class RemoteWebInfo {
	    hasWebUrl: boolean;
	    provider: string;
	    providerName: string;
	    webBaseUrl: string;
	
	    static createFrom(source: any = {}) {
	        return new RemoteWebInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.hasWebUrl = source["hasWebUrl"];
	        this.provider = source["provider"];
	        this.providerName = source["providerName"];
	        this.webBaseUrl = source["webBaseUrl"];
	    }
	}
	export class RepoScript {
	    name: string;
	    category: string;
	    categoryLabel: string;
	    sourceFile: string;
	    executable: string;
	    arguments: string[];
	    displayCommand: string;
	
	    static createFrom(source: any = {}) {
	        return new RepoScript(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.category = source["category"];
	        this.categoryLabel = source["categoryLabel"];
	        this.sourceFile = source["sourceFile"];
	        this.executable = source["executable"];
	        this.arguments = source["arguments"];
	        this.displayCommand = source["displayCommand"];
	    }
	}
	export class SwimlaneColumn {
	    id: string;
	    role: string;
	    title: string;
	    subtitle: string;
	    colorHex: string;
	    subLaneCount: number;
	    commitCount: number;
	    branchNames: string[];
	    defaultPrefix: string;
	
	    static createFrom(source: any = {}) {
	        return new SwimlaneColumn(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.role = source["role"];
	        this.title = source["title"];
	        this.subtitle = source["subtitle"];
	        this.colorHex = source["colorHex"];
	        this.subLaneCount = source["subLaneCount"];
	        this.commitCount = source["commitCount"];
	        this.branchNames = source["branchNames"];
	        this.defaultPrefix = source["defaultPrefix"];
	    }
	}
	export class WorktreeItem {
	    path: string;
	    name: string;
	    headSha: string;
	    shortSha: string;
	    branch: string;
	    isMain: boolean;
	    isCurrent: boolean;
	    isDetached: boolean;
	    isLocked: boolean;
	    isPrunable: boolean;
	
	    static createFrom(source: any = {}) {
	        return new WorktreeItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.path = source["path"];
	        this.name = source["name"];
	        this.headSha = source["headSha"];
	        this.shortSha = source["shortSha"];
	        this.branch = source["branch"];
	        this.isMain = source["isMain"];
	        this.isCurrent = source["isCurrent"];
	        this.isDetached = source["isDetached"];
	        this.isLocked = source["isLocked"];
	        this.isPrunable = source["isPrunable"];
	    }
	}
	export class StashEntry {
	    selector: string;
	    hash: string;
	    shortHash: string;
	    baseHash: string;
	    summary: string;
	    relativeTime: string;
	
	    static createFrom(source: any = {}) {
	        return new StashEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.selector = source["selector"];
	        this.hash = source["hash"];
	        this.shortHash = source["shortHash"];
	        this.baseHash = source["baseHash"];
	        this.summary = source["summary"];
	        this.relativeTime = source["relativeTime"];
	    }
	}
	export class WorkspaceHealth {
	    isClean: boolean;
	    uncommittedCount: number;
	    untrackedCount: number;
	    stagedCount: number;
	    unstagedCount: number;
	    conflictedCount: number;
	    totalChangedCount: number;
	    summaryText: string;
	    files: ChangedFileEntry[];
	
	    static createFrom(source: any = {}) {
	        return new WorkspaceHealth(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.isClean = source["isClean"];
	        this.uncommittedCount = source["uncommittedCount"];
	        this.untrackedCount = source["untrackedCount"];
	        this.stagedCount = source["stagedCount"];
	        this.unstagedCount = source["unstagedCount"];
	        this.conflictedCount = source["conflictedCount"];
	        this.totalChangedCount = source["totalChangedCount"];
	        this.summaryText = source["summaryText"];
	        this.files = this.convertValues(source["files"], ChangedFileEntry);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class RepoSnapshot {
	    repoPath: string;
	    repoName: string;
	    head: HeadInfo;
	    remoteDefault: string;
	    remoteWeb: RemoteWebInfo;
	    release: ReleaseInfo;
	    workspace: WorkspaceHealth;
	    operation: OperationState;
	    branches: BranchHealthItem[];
	    stashes: StashEntry[];
	    worktrees: WorktreeItem[];
	    remotes: string[];
	    commits: CommitNode[];
	    swimlaneColumns: SwimlaneColumn[];
	    maxGraphWidth: number;
	
	    static createFrom(source: any = {}) {
	        return new RepoSnapshot(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.repoPath = source["repoPath"];
	        this.repoName = source["repoName"];
	        this.head = this.convertValues(source["head"], HeadInfo);
	        this.remoteDefault = source["remoteDefault"];
	        this.remoteWeb = this.convertValues(source["remoteWeb"], RemoteWebInfo);
	        this.release = this.convertValues(source["release"], ReleaseInfo);
	        this.workspace = this.convertValues(source["workspace"], WorkspaceHealth);
	        this.operation = this.convertValues(source["operation"], OperationState);
	        this.branches = this.convertValues(source["branches"], BranchHealthItem);
	        this.stashes = this.convertValues(source["stashes"], StashEntry);
	        this.worktrees = this.convertValues(source["worktrees"], WorktreeItem);
	        this.remotes = source["remotes"];
	        this.commits = this.convertValues(source["commits"], CommitNode);
	        this.swimlaneColumns = this.convertValues(source["swimlaneColumns"], SwimlaneColumn);
	        this.maxGraphWidth = source["maxGraphWidth"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class StagingHunk {
	    index: number;
	    header: string;
	    oldStart: number;
	    oldLines: number;
	    newStart: number;
	    newLines: number;
	    rawPatch: string;
	    lines: DiffHunkLine[];
	
	    static createFrom(source: any = {}) {
	        return new StagingHunk(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.index = source["index"];
	        this.header = source["header"];
	        this.oldStart = source["oldStart"];
	        this.oldLines = source["oldLines"];
	        this.newStart = source["newStart"];
	        this.newLines = source["newLines"];
	        this.rawPatch = source["rawPatch"];
	        this.lines = this.convertValues(source["lines"], DiffHunkLine);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class StartupPayload {
	    initialRepoPath: string;
	    candidatePath: string;
	    settings: AppSettings;
	
	    static createFrom(source: any = {}) {
	        return new StartupPayload(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.initialRepoPath = source["initialRepoPath"];
	        this.candidatePath = source["candidatePath"];
	        this.settings = this.convertValues(source["settings"], AppSettings);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	export class TurnResult {
	    ok: boolean;
	    phase: string;
	    progressPhase: string;
	    summary: string;
	    detail: string;
	
	    static createFrom(source: any = {}) {
	        return new TurnResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.ok = source["ok"];
	        this.phase = source["phase"];
	        this.progressPhase = source["progressPhase"];
	        this.summary = source["summary"];
	        this.detail = source["detail"];
	    }
	}
	export class WorkingFileDiff {
	    filePath: string;
	    staged: boolean;
	    isBinary: boolean;
	    isUntracked: boolean;
	    hunks: StagingHunk[];
	
	    static createFrom(source: any = {}) {
	        return new WorkingFileDiff(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filePath = source["filePath"];
	        this.staged = source["staged"];
	        this.isBinary = source["isBinary"];
	        this.isUntracked = source["isUntracked"];
	        this.hunks = this.convertValues(source["hunks"], StagingHunk);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	

}

export namespace packages {
	
	export class ActionRequest {
	    action: string;
	    manager: string;
	    id: string;
	    name: string;
	    location: string;
	
	    static createFrom(source: any = {}) {
	        return new ActionRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.action = source["action"];
	        this.manager = source["manager"];
	        this.id = source["id"];
	        this.name = source["name"];
	        this.location = source["location"];
	    }
	}
	export class BackupEntry {
	    name: string;
	    sizeBytes: number;
	    timestamp: string;
	
	    static createFrom(source: any = {}) {
	        return new BackupEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.sizeBytes = source["sizeBytes"];
	        this.timestamp = source["timestamp"];
	    }
	}
	export class PackageItem {
	    name: string;
	    id: string;
	    version: string;
	    availableVersion?: string;
	    manager: string;
	    scope: string;
	    category: string;
	    location?: string;
	    summary?: string;
	    installed?: boolean;
	
	    static createFrom(source: any = {}) {
	        return new PackageItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.id = source["id"];
	        this.version = source["version"];
	        this.availableVersion = source["availableVersion"];
	        this.manager = source["manager"];
	        this.scope = source["scope"];
	        this.category = source["category"];
	        this.location = source["location"];
	        this.summary = source["summary"];
	        this.installed = source["installed"];
	    }
	}
	export class ManagerInfo {
	    id: string;
	    name: string;
	    available: boolean;
	    enabled: boolean;
	    version: string;
	    scope: string;
	    binaryPath: string;
	
	    static createFrom(source: any = {}) {
	        return new ManagerInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.available = source["available"];
	        this.enabled = source["enabled"];
	        this.version = source["version"];
	        this.scope = source["scope"];
	        this.binaryPath = source["binaryPath"];
	    }
	}
	export class PackageSettings {
	    schemaVersion: number;
	    defaultScopeFilter: string;
	    defaultCategoryFilter: string;
	    confirmMutatingActions: boolean;
	    dryRunMode: boolean;
	    scanWingetApps: boolean;
	    hideSystemRedistributables: boolean;
	    wingetMaxItems: number;
	    cacheStartupScan: boolean;
	    logActionHistory: boolean;
	    autoRefreshPath: boolean;
	    maxBackups: number;
	    pinnedPackages: string[];
	    hiddenPackages: string[];
	    enabledProviders: Record<string, boolean>;
	
	    static createFrom(source: any = {}) {
	        return new PackageSettings(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.schemaVersion = source["schemaVersion"];
	        this.defaultScopeFilter = source["defaultScopeFilter"];
	        this.defaultCategoryFilter = source["defaultCategoryFilter"];
	        this.confirmMutatingActions = source["confirmMutatingActions"];
	        this.dryRunMode = source["dryRunMode"];
	        this.scanWingetApps = source["scanWingetApps"];
	        this.hideSystemRedistributables = source["hideSystemRedistributables"];
	        this.wingetMaxItems = source["wingetMaxItems"];
	        this.cacheStartupScan = source["cacheStartupScan"];
	        this.logActionHistory = source["logActionHistory"];
	        this.autoRefreshPath = source["autoRefreshPath"];
	        this.maxBackups = source["maxBackups"];
	        this.pinnedPackages = source["pinnedPackages"];
	        this.hiddenPackages = source["hiddenPackages"];
	        this.enabledProviders = source["enabledProviders"];
	    }
	}
	export class PackageSnapshot {
	    generatedAt: string;
	    dataDir: string;
	    settings?: PackageSettings;
	    managers: ManagerInfo[];
	    packages: PackageItem[];
	    discovery: PackageItem[];
	    history: string[];
	    backups: BackupEntry[];
	
	    static createFrom(source: any = {}) {
	        return new PackageSnapshot(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.generatedAt = source["generatedAt"];
	        this.dataDir = source["dataDir"];
	        this.settings = this.convertValues(source["settings"], PackageSettings);
	        this.managers = this.convertValues(source["managers"], ManagerInfo);
	        this.packages = this.convertValues(source["packages"], PackageItem);
	        this.discovery = this.convertValues(source["discovery"], PackageItem);
	        this.history = source["history"];
	        this.backups = this.convertValues(source["backups"], BackupEntry);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ActionResult {
	    ok: boolean;
	    outcome: string;
	    command: string;
	    output: string;
	    state?: PackageSnapshot;
	
	    static createFrom(source: any = {}) {
	        return new ActionResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.ok = source["ok"];
	        this.outcome = source["outcome"];
	        this.command = source["command"];
	        this.output = source["output"];
	        this.state = this.convertValues(source["state"], PackageSnapshot);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class ShadowedBinary {
	    binary: string;
	    activePath: string;
	    shadowed: string[];
	
	    static createFrom(source: any = {}) {
	        return new ShadowedBinary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.binary = source["binary"];
	        this.activePath = source["activePath"];
	        this.shadowed = source["shadowed"];
	    }
	}
	export class MissingBinDir {
	    manager: string;
	    expectedPath: string;
	    toolCount: number;
	
	    static createFrom(source: any = {}) {
	        return new MissingBinDir(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.manager = source["manager"];
	        this.expectedPath = source["expectedPath"];
	        this.toolCount = source["toolCount"];
	    }
	}
	export class DoctorReport {
	    checkedAt: string;
	    totalPathDirs: number;
	    deadPathDirs: string[];
	    duplicateDirs: string[];
	    missingBinDirs: MissingBinDir[];
	    shadowedBins: ShadowedBinary[];
	
	    static createFrom(source: any = {}) {
	        return new DoctorReport(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.checkedAt = source["checkedAt"];
	        this.totalPathDirs = source["totalPathDirs"];
	        this.deadPathDirs = source["deadPathDirs"];
	        this.duplicateDirs = source["duplicateDirs"];
	        this.missingBinDirs = this.convertValues(source["missingBinDirs"], MissingBinDir);
	        this.shadowedBins = this.convertValues(source["shadowedBins"], ShadowedBinary);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	
	
	

}

