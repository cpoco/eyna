declare namespace Type {
	enum Sort {
		DepthFirst = 0,
		ShallowFirst = 1,
	}
	enum FileType {
		Favorite = -2,
		Drive = -1,
		None = 0,
		Directory = 1,
		Link = 2,
		File = 3,
		Special = 10,
	}
	enum LinkType {
		None = 0,
		Symbolic = 1,
		Junction = 2,
		Shortcut = 3,
		Bookmark = 4,
	}
	enum Opt {
		READONLY = 1 << 0,
		HIDDEN = 1 << 1,
		SYSTEM = 1 << 2,
		CLOUD = 1 << 3,
		ENTRY = 1 << 4,
		IMPLICIT = 1 << 5,
		ENCRYPTED = 1 << 6,
	}
	enum Git {
		IX_NEW = 1 << 0,
		IX_MODIFIED = 1 << 1,
		IX_DELETED = 1 << 2,
		IX_TYPECHANGE = 1 << 4,
		WT_NEW = 1 << 7,
		WT_MODIFIED = 1 << 8,
		WT_DELETED = 1 << 9,
		WT_TYPECHANGE = 1 << 10,
		IGNORED = 1 << 14,
		CONFLICTED = 1 << 15,
		INTERNAL = 1 << 20,
		PHANTOM = 1 << 21,
		SUBMODULE = 1 << 23,
	}
	type Archive = {
		readonly full: string
		readonly base: string
		readonly henc: boolean
		readonly list: Attribute[]
		readonly s: bigint
		readonly d: number
		readonly f: number
		readonly e: number
	}
	type ArchiveReader = {
		readonly size: bigint
		readonly reader: NodeJS.ReadableStream
	}
	type Attributes = (Attribute | null)[]
	type Attribute = {
		readonly file_type: FileType
		readonly full: string
		readonly base: string
		readonly rltv: string
		readonly name: string
		readonly stem: string
		readonly exte: string
		readonly link_type: LinkType
		readonly link: string | null
		readonly size: bigint
		readonly ctime: bigint
		readonly mtime: bigint
		readonly x?: {
			readonly opt?: number
			readonly git?: number
		}
	}
	type Volume = {
		readonly full: string
		readonly name: string
	}
	type Directory = {
		readonly full: string
		readonly base: string
		readonly list: Item[]
		readonly s: bigint
		readonly d: number
		readonly f: number
		readonly e: number
	}
	type Item = {
		readonly type: FileType
		readonly rltv: string
	}
	type GitStatus = Record<string, number>
	type GitInfo = {
		readonly wdir: string
		readonly brch: string
		readonly status: GitStatus
	}
	type WatchCallback = (id: number, depth: number, abstract: string) => void
}
