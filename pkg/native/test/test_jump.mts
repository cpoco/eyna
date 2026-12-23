// node --import tsx --test pkg/native/test/test_jump.mts

import assert from "node:assert/strict"
import path from "node:path/posix"
import { describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { TEST } from "./_util.mts"

const JUMP = path.join(TEST, "JUMP")

const [EXTE, LINK_TYPE] = process.platform == "win32"
	? [".lnk", native.LinkType.Shortcut]
	: [".alias", native.LinkType.Bookmark]

function item(
	full: string,
	file_type: native.FileType,
	link_type: native.LinkType = native.LinkType.None,
	link: string | null = null,
) {
	return { full, file_type, link_type, link }
}

describe("jump", () => {
	const cases = [
		{
			name: "parent",
			target: TEST,
			chain: [
				item(TEST, native.FileType.Directory),
			],
		},
		{
			name: "dir",
			target: path.join(JUMP, "dir"),
			chain: [
				item(path.join(JUMP, "dir"), native.FileType.Directory),
			],
		},
		{
			name: "file",
			target: path.join(JUMP, "file"),
			chain: [
				item(path.join(JUMP, "file"), native.FileType.File),
			],
		},
		{
			name: "lr_dir",
			target: path.join(JUMP, "lr_dir"),
			chain: [
				item(path.join(JUMP, "lr_dir"), native.FileType.Link, native.LinkType.Symbolic, "dir"),
				item(path.join(JUMP, "dir"), native.FileType.Directory),
			],
		},
		{
			name: "lr_file",
			target: path.join(JUMP, "lr_file"),
			chain: [
				item(path.join(JUMP, "lr_file"), native.FileType.Link, native.LinkType.Symbolic, "file"),
				item(path.join(JUMP, "file"), native.FileType.File),
			],
		},
	]

	for (const { name, target, chain } of cases) {
		it(`${name}${EXTE} のリンク先を最終ターゲットまで辿れる`, async () => {
			const full = path.join(JUMP, name + EXTE)
			const attributes = await native.getAttribute(full)

			assert.deepEqual(
				attributes.map((a) => item(a.full, a.file_type, a.link_type, a.link)),
				[item(full, native.FileType.File, LINK_TYPE, target), ...chain],
			)
		})
	}
})
