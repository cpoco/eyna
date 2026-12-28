// node --import tsx --test pkg/native/test/test_arc_tzst.mts

import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { once } from "node:events"
import path from "node:path/posix"
import { type Readable } from "node:stream"
import { describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, readStream } from "./_util.mts"

describe("archive (tzst)", () => {
	const TZST = path.join(import.meta.dirname ?? __dirname, "fixtures", "test.tzst")

	it("getArchive でエントリ一覧と属性を取得できる", async () => {
		const arc = await native.getArchive(TZST, "", 10)

		assert.equal(arc.s, 35n)
		assert.equal(arc.d, 5)
		assert.equal(arc.f, 5)
		assert.equal(arc.e, 0)

		assert.equal(arc.henc, false)
		assert.equal(arc.list.length, 10)

		assert.equal(arc.list[0].file_type, 1)
		assert.equal(arc.list[0].full, "dir/")
		assert.equal(arc.list[0].link_type, 0)
		assert.equal(arc.list[0].link, null)
		assert.equal(arc.list[0].size, 0n)
		assert.equal(arc.list[0].ctime, 0n)
		assert.equal(arc.list[0].mtime, 1735689600_000000000n)
		assert.equal(arc.list[0].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[1].file_type, 1)
		assert.equal(arc.list[1].full, "dir/dir")
		assert.equal(arc.list[1].link_type, 0)
		assert.equal(arc.list[1].link, null)
		assert.equal(arc.list[1].size, 0n)
		assert.equal(arc.list[1].ctime, 0n)
		assert.equal(arc.list[1].mtime, 0n)
		assert.equal(arc.list[1].x?.opt, native.Opt.READONLY | native.Opt.ENTRY | native.Opt.IMPLICIT)

		assert.equal(arc.list[2].file_type, 1)
		assert.equal(arc.list[2].full, "dir/dir/dir")
		assert.equal(arc.list[2].link_type, 0)
		assert.equal(arc.list[2].link, null)
		assert.equal(arc.list[2].size, 0n)
		assert.equal(arc.list[2].ctime, 0n)
		assert.equal(arc.list[2].mtime, 0n)
		assert.equal(arc.list[2].x?.opt, native.Opt.READONLY | native.Opt.ENTRY | native.Opt.IMPLICIT)

		assert.equal(arc.list[3].file_type, 1)
		assert.equal(arc.list[3].full, "dir/dir/dir/dir")
		assert.equal(arc.list[3].link_type, 0)
		assert.equal(arc.list[3].link, null)
		assert.equal(arc.list[3].size, 0n)
		assert.equal(arc.list[3].ctime, 0n)
		assert.equal(arc.list[3].mtime, 0n)
		assert.equal(arc.list[3].x?.opt, native.Opt.READONLY | native.Opt.ENTRY | native.Opt.IMPLICIT)

		assert.equal(arc.list[4].file_type, 1)
		assert.equal(arc.list[4].full, "dir/dir/dir/dir/dir/")
		assert.equal(arc.list[4].link_type, 0)
		assert.equal(arc.list[4].link, null)
		assert.equal(arc.list[4].size, 0n)
		assert.equal(arc.list[4].ctime, 0n)
		assert.equal(arc.list[4].mtime, 1735689600_000000000n)
		assert.equal(arc.list[4].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[5].file_type, 3)
		assert.equal(arc.list[5].full, "dir/file.txt")
		assert.equal(arc.list[5].link_type, 0)
		assert.equal(arc.list[5].link, null)
		assert.equal(arc.list[5].size, 12n)
		assert.equal(arc.list[5].ctime, 0n)
		assert.equal(arc.list[5].mtime, 1735689600_000000000n)
		assert.equal(arc.list[5].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[6].file_type, 3)
		assert.equal(arc.list[6].full, "empty.txt")
		assert.equal(arc.list[6].link_type, 0)
		assert.equal(arc.list[6].link, null)
		assert.equal(arc.list[6].size, 0n)
		assert.equal(arc.list[6].ctime, 0n)
		assert.equal(arc.list[6].mtime, 1735689600_000000000n)
		assert.equal(arc.list[6].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[7].file_type, 3)
		assert.equal(arc.list[7].full, "file.txt")
		assert.equal(arc.list[7].link_type, 0)
		assert.equal(arc.list[7].link, null)
		assert.equal(arc.list[7].size, 8n)
		assert.equal(arc.list[7].ctime, 0n)
		assert.equal(arc.list[7].mtime, 1735689600_000000000n)
		assert.equal(arc.list[7].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[8].file_type, 3)
		assert.equal(arc.list[8].full, "🍋")
		assert.equal(arc.list[8].link_type, 0)
		assert.equal(arc.list[8].link, null)
		assert.equal(arc.list[8].size, 4n)
		assert.equal(arc.list[8].ctime, 0n)
		assert.equal(arc.list[8].mtime, 1735689600_000000000n)
		assert.equal(arc.list[8].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)

		assert.equal(arc.list[9].file_type, 3)
		assert.equal(arc.list[9].full, "🍋‍🟩")
		assert.equal(arc.list[9].link_type, 0)
		assert.equal(arc.list[9].link, null)
		assert.equal(arc.list[9].size, 11n)
		assert.equal(arc.list[9].ctime, 0n)
		assert.equal(arc.list[9].mtime, 1735689600_000000000n)
		assert.equal(arc.list[9].x?.opt, native.Opt.READONLY | native.Opt.ENTRY)
	})

	it("getArchiveEntry でエントリ内容と seek 読み込みができる", async () => {
		const entry0 = await native.getArchiveEntry(TZST, "empty.txt")
		assert.equal(entry0.size, 0n)
		const buf0 = await readStream(entry0.reader)
		assert.equal(buf0.length, 0)

		const entry0Seek = await native.getArchiveEntry(TZST, "empty.txt", 1n)
		assert.equal(entry0Seek.size, 0n)
		const buf0Seek = await readStream(entry0Seek.reader)
		assert.equal(buf0Seek.length, 0)

		const entry1 = await native.getArchiveEntry(TZST, "file.txt")
		assert.equal(entry1.size, 8n)
		const buf1 = await readStream(entry1.reader)
		assert.equal(buf1.toString(), "file.txt")

		const entry2 = await native.getArchiveEntry(TZST, "dir/file.txt")
		assert.equal(entry2.size, 12n)
		const buf2 = await readStream(entry2.reader)
		assert.equal(buf2.toString(), "dir/file.txt")

		const entry3 = await native.getArchiveEntry(TZST, "🍋")
		assert.equal(entry3.size, 4n)
		const buf3 = await readStream(entry3.reader)
		assert.equal(buf3.toString(), "🍋")

		const entry4 = await native.getArchiveEntry(TZST, "🍋‍🟩")
		assert.equal(entry4.size, 11n)
		const buf4 = await readStream(entry4.reader)
		assert.equal(buf4.toString(), "🍋‍🟩")

		const entry5 = await native.getArchiveEntry(TZST, "🍋‍🟩", 7n)
		assert.equal(entry5.size, 11n)
		const buf5 = await readStream(entry5.reader)
		assert.equal(buf5.toString(), "🟩")
	})

	it("空アーカイブの getArchive は空の一覧を返す", async () => {
		const EMPTY = path.join(import.meta.dirname ?? __dirname, "fixtures", "test_empty.tzst")
		const arc = await native.getArchive(EMPTY, "", 10)

		assert.equal(arc.s, 0n)
		assert.equal(arc.d, 0)
		assert.equal(arc.f, 0)
		assert.equal(arc.e, 0)

		assert.equal(arc.henc, false)
		assert.equal(arc.list.length, 0)
	})

	it("存在しないエントリ・アーカイブ・不正なパスはエラーになる", async () => {
		await assert.rejects(
			async () => await native.getArchiveEntry(TZST, "not-found.txt"),
			(err) => err === ERROR.FAILED,
		)
		await assert.rejects(
			async () => await native.getArchiveEntry(TZST + ".not-found", "file.txt"),
			(err) => err === ERROR.FAILED,
		)

		for (const error_path of ["", ".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.getArchive(error_path, ""),
				(err) => err === ERROR.INVALID_PATH,
			)
		}

		for (const error_path of [".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.getArchive(TZST, error_path),
				(err) => err === ERROR.INVALID_T_PATH,
			)
			await assert.rejects(
				async () => await native.getArchiveEntry(TZST, error_path),
				(err) => err === ERROR.INVALID_T_PATH,
			)
		}
	})

	it("大きなエントリでバックプレッシャーが効き、再開後に全データを欠損なく読み込める", async () => {
		const LARGE = path.join(import.meta.dirname ?? __dirname, "fixtures", "test_large.tzst")
		const SIZE = 10 * 1024 * 1024

		const entry = await native.getArchiveEntry(LARGE, "large.bin")
		const reader = entry.reader as Readable
		try {
			assert.equal(entry.size, BigInt(SIZE))

			await new Promise((resolve) => setTimeout(resolve, 100))

			assert.ok(reader.readableLength > 0)
			assert.ok(reader.readableLength < 1024 * 1024)

			const buf = await readStream(reader)
			assert.equal(buf.length, SIZE)

			const expected = Buffer.alloc(SIZE)
			for (let i = 0; i < SIZE; i++) {
				expected[i] = i & 0xff
			}
			assert.equal(Buffer.compare(buf, expected), 0)
		}
		finally {
			reader.destroy()
		}
	})

	it("大きなエントリの読み込み途中で reader.destroy() しても正常に終了できる", async () => {
		const LARGE = path.join(import.meta.dirname ?? __dirname, "fixtures", "test_large.tzst")
		const SIZE = 10 * 1024 * 1024

		const entry = await native.getArchiveEntry(LARGE, "large.bin")
		const reader = entry.reader as Readable
		try {
			assert.equal(entry.size, BigInt(SIZE))

			const first = await new Promise<Buffer>((resolve) => {
				reader.once("data", (chunk: Buffer) => {
					reader.pause()
					resolve(chunk)
				})
				reader.resume()
			})
			assert.ok(first.length > 0)
			assert.ok(first.length < SIZE)

			const closed = once(reader, "close")
			reader.destroy()
			await closed

			assert.equal(reader.destroyed, true)
		}
		finally {
			reader.destroy()
		}
	})

	it("未消費・未破棄の reader が残っていてもプロセスがハングせず終了する", () => {
		const LARGE = path.join(import.meta.dirname ?? __dirname, "fixtures", "test_large.tzst")
		execFileSync(
			process.execPath,
			[
				"--import",
				"tsx",
				"-e",
				`import * as native from "@eyna/native/lib/browser.ts"; await native.getArchiveEntry(${
					JSON.stringify(LARGE)
				}, "large.bin");`,
			],
			{ timeout: 10_000 },
		)
	})
})
