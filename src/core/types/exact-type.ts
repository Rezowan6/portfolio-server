export type Exact<T, Shape extends T> = Shape &
	Record<Exclude<keyof Shape, keyof T>, never>;
