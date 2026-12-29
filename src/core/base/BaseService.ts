export abstract class BaseService<TDependencies extends object> {
	protected readonly dependencies: TDependencies;

	protected constructor(dependencies: TDependencies) {
		this.dependencies = dependencies;
	}
}
