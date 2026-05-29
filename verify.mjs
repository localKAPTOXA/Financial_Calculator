import assert from "node:assert/strict";
import {
  CalculatorError,
  ROUNDING_MODES,
  evaluateExpression,
  formatComputedResult,
  formatRoundedInteger,
  parseDecimal,
} from "./calculator-core.mjs";

function compute(operandTexts, operations) {
  const operands = operandTexts.map((value, index) => parseDecimal(value, `Число ${index + 1}`));
  return evaluateExpression({ operands, operations });
}

const sum = compute(["1 000 000 000 000", "0", "0", "0"], ["+", "+", "+"]);
assert.equal(formatComputedResult(sum), "1 000 000 000 000");

const precedenceCase = compute(["1", "2", "3", "4"], ["+", "+", "*"]);
assert.equal(formatComputedResult(precedenceCase), "21");

const divisionCase = compute(["8", "3", "2", "1"], ["/", "/", "-"]);
assert.equal(formatComputedResult(divisionCase), "4.333333");

const commaCase = compute(["1,25", "2,5", "0", "0"], ["*", "+", "+"]);
assert.equal(formatComputedResult(commaCase), "3.125");

const roundedMathCase = compute(["2.5", "0", "0", "0"], ["+", "+", "+"]);
assert.equal(formatRoundedInteger(roundedMathCase, ROUNDING_MODES.MATHEMATICAL), "3");
assert.equal(formatRoundedInteger(roundedMathCase, ROUNDING_MODES.BANKERS), "2");
assert.equal(formatRoundedInteger(roundedMathCase, ROUNDING_MODES.TRUNCATE), "2");

const negativeBankersCase = compute(["-3.5", "0", "0", "0"], ["+", "+", "+"]);
assert.equal(formatRoundedInteger(negativeBankersCase, ROUNDING_MODES.BANKERS), "-4");

assert.throws(
  () => parseDecimal("1  23 5.67", "Число 1"),
  (error) => error instanceof CalculatorError && /некорректный формат/.test(error.message)
);

assert.throws(
  () => compute(["1", "1", "0", "0"], ["+", "/", "+"]),
  (error) => error instanceof CalculatorError && /Нельзя делить на ноль/.test(error.message)
);

assert.throws(
  () => compute(["1 000 000 000 000", "2", "0", "0"], ["*", "+", "+"]),
  (error) => error instanceof CalculatorError && /Переполнение/.test(error.message)
);

console.log("Проверки пройдены.");
