export class FinancialCalculationError extends Error {
  constructor(
    public readonly operation: string,
    message: string
  ) {
    super(message);
    this.name = "FinancialCalculationError";
  }
}
