export abstract class BaseService {
	protected constructor() {}

	protected async execute<T>(operation: () => Promise<T>): Promise<T> {
		return operation();
	}
}
