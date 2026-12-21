export class DeferredPromise<T> {
	public readonly promise: Promise<T>
	public readonly resolve: (value: T | PromiseLike<T>) => void
	public readonly reject: (reason?: unknown) => void

	constructor() {
		let resolve!: (value: T | PromiseLike<T>) => void
		let reject!: (reason?: unknown) => void
		this.promise = new Promise<T>((res, rej) => {
			resolve = res
			reject = rej
		})
		this.resolve = resolve
		this.reject = reject
	}
}
