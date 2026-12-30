// node --import tsx --test pkg/native/test/test_arc_tar.mts

import assert from "node:assert/strict"
import fs from "node:fs/promises"
import path from "node:path/posix"
import { describe, it } from "node:test"

import { requireNative } from "@eyna/native/lib/_require.ts"
import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, readStream, TEST } from "./_util.mts"

describe("archive (tar)", () => {
	const TAR = path.join(import.meta.dirname ?? __dirname, "fixtures", "test.tar")

	it("getArchive でエントリ一覧と属性を取得できる", async () => {
		const arc = await native.getArchive(TAR, "", 10)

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
		const entry0 = await native.getArchiveEntry(TAR, "empty.txt")
		assert.equal(entry0.size, 0n)
		const buf0 = await readStream(entry0.reader)
		assert.equal(buf0.length, 0)

		const entry0Seek = await native.getArchiveEntry(TAR, "empty.txt", 1n)
		assert.equal(entry0Seek.size, 0n)
		const buf0Seek = await readStream(entry0Seek.reader)
		assert.equal(buf0Seek.length, 0)

		const entry1 = await native.getArchiveEntry(TAR, "file.txt")
		assert.equal(entry1.size, 8n)
		const buf1 = await readStream(entry1.reader)
		assert.equal(buf1.toString(), "file.txt")

		const entry2 = await native.getArchiveEntry(TAR, "dir/file.txt")
		assert.equal(entry2.size, 12n)
		const buf2 = await readStream(entry2.reader)
		assert.equal(buf2.toString(), "dir/file.txt")

		const entry3 = await native.getArchiveEntry(TAR, "🍋")
		assert.equal(entry3.size, 4n)
		const buf3 = await readStream(entry3.reader)
		assert.equal(buf3.toString(), "🍋")

		const entry4 = await native.getArchiveEntry(TAR, "🍋‍🟩")
		assert.equal(entry4.size, 11n)
		const buf4 = await readStream(entry4.reader)
		assert.equal(buf4.toString(), "🍋‍🟩")

		const entry5 = await native.getArchiveEntry(TAR, "🍋‍🟩", 7n)
		assert.equal(entry5.size, 11n)
		const buf5 = await readStream(entry5.reader)
		assert.equal(buf5.toString(), "🟩")
	})

	it("空アーカイブの getArchive は空の一覧を返す", async () => {
		const EMPTY = path.join(import.meta.dirname ?? __dirname, "fixtures", "test_empty.tar")
		const arc = await native.getArchive(EMPTY, "", 10)

		assert.equal(arc.s, 0n)
		assert.equal(arc.d, 0)
		assert.equal(arc.f, 0)
		assert.equal(arc.e, 0)

		assert.equal(arc.henc, false)
		assert.equal(arc.list.length, 0)
	})

	it("エントリ名が ./ で始まるアーカイブを test.tar と同じように一覧・読み込みできる", async () => {
		const DOT = path.join(import.meta.dirname ?? __dirname, "fixtures", "test_dot.tar")

		for (const [base, depth] of [["", 10], ["dir", 0]] as const) {
			const dot = await native.getArchive(DOT, base, depth)
			const arc = await native.getArchive(TAR, base, depth)
			assert.deepEqual({ ...dot, full: "" }, { ...arc, full: "" })
		}

		for (const name of ["🍋", "🍋‍🟩", "file.txt", "dir/file.txt"]) {
			const entry = await native.getArchiveEntry(DOT, name)
			assert.equal((await readStream(entry.reader)).toString(), name)
		}
		const empty = await native.getArchiveEntry(DOT, "empty.txt")
		assert.equal(empty.size, 0n)
		assert.equal((await readStream(empty.reader)).length, 0)
	})

	it("スパースファイルの全量読み込みと seek 読み込みができる", async () => {
		const SPARSE = path.join(import.meta.dirname ?? __dirname, "fixtures", "test_sparse.tar")
		const expected = Buffer.alloc(10000)
		expected.write("ABCD", 4096)
		expected.write("EFGH", 8192)

		const arc = await native.getArchive(SPARSE, "", 10)
		assert.equal(arc.e, 0)
		assert.equal(arc.f, 1)
		assert.equal(arc.s, 10000n)
		assert.equal(arc.list[0].full, "sparse.bin")
		assert.equal(arc.list[0].size, 10000n)

		const full = await native.getArchiveEntry(SPARSE, "sparse.bin")
		assert.equal(full.size, 10000n)
		assert.deepEqual(await readStream(full.reader), expected)

		for (const seek of [100n, 4096n, 4098n, 6000n, 8192n, 9000n, 10000n]) {
			const entry = await native.getArchiveEntry(SPARSE, "sparse.bin", seek)
			assert.equal(entry.size, 10000n)
			assert.deepEqual(await readStream(entry.reader), expected.subarray(Number(seek)))
		}
	})

	it("開けない・途中で読めないアーカイブの getArchive は e=1 になる", async () => {
		const DIR = path.join(TEST, "archive-broken")
		const GARBAGE = path.join(DIR, "garbage.tar")
		const TRUNCATED = path.join(DIR, "truncated.tar")

		await fs.rm(DIR, { recursive: true, force: true })
		await fs.mkdir(DIR, { recursive: true })
		await fs.writeFile(GARBAGE, "not an archive".repeat(100))
		// 4 件目のヘッダー（4608 バイト目から）の途中で切る
		await fs.writeFile(TRUNCATED, (await fs.readFile(TAR)).subarray(0, 4708))

		for (const [abst, length] of [[TAR + ".not-found", 0], [GARBAGE, 0], [TRUNCATED, 3]] as const) {
			const arc = await native.getArchive(abst, "", 10)
			assert.equal(arc.e, 1, abst)
			assert.equal(arc.henc, false, abst)
			assert.equal(arc.list.length, length, abst)
		}
	})

	it("存在しないエントリ・アーカイブ・不正なパスはエラーになる", async () => {
		await assert.rejects(
			async () => await native.getArchiveEntry(TAR, "not-found.txt"),
			(err) => err === ERROR.FAILED,
		)
		await assert.rejects(
			async () => await native.getArchiveEntry(TAR + ".not-found", "file.txt"),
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
				async () => await native.getArchive(TAR, error_path),
				(err) => err === ERROR.INVALID_T_PATH,
			)
			await assert.rejects(
				async () => await native.getArchiveEntry(TAR, error_path),
				(err) => err === ERROR.INVALID_T_PATH,
			)
		}

		for (const [base, depth] of [["", -1], ["dir", 100], ["dir", 0x7fffffff]] as const) {
			await assert.rejects(
				async () => await native.getArchive(TAR, base, depth),
				(err) => err === ERROR.INVALID_ARGUMENT,
			)
		}

		for (const seek of [-1n, 1n << 63n, 1n << 64n]) {
			await assert.rejects(
				async () => await native.getArchiveEntry(TAR, "file.txt", seek),
				(err) => err === ERROR.INVALID_ARGUMENT,
			)
		}

		const raw = requireNative()
		for (const args of [[TAR, "file.txt"], [TAR, "file.txt", 0], [123, "file.txt", 0n], [TAR, 123, 0n]] as const) {
			await assert.rejects(
				async () => await (raw.getArchiveEntry as (...a: readonly unknown[]) => Promise<unknown>)(...args),
				(err) => err === ERROR.INVALID_ARGUMENT,
			)
		}
	})
})
