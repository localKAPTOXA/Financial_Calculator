(function attachCalculatorCore(globalScope) {
  class CalculatorError extends Error {
    constructor(message, details = {}) {
      super(message);
      this.name = "CalculatorError";
      Object.assign(this, details);
    }
  }

  const SCALE_DIGITS = 10;
  const DISPLAY_DIGITS = 6;
  const MAX_INTEGER_PART = 1_000_000_000_000n;
  const SCALE = 10n ** BigInt(SCALE_DIGITS);
  const MAX_ABS_VALUE = MAX_INTEGER_PART * SCALE;
  const ROUNDING_MODES = {
    MATHEMATICAL: "mathematical",
    BANKERS: "bankers",
    TRUNCATE: "truncate",
  };

  const HIGH_PRIORITY_OPERATIONS = new Set(["*", "/"]);
  const SPACE_CHARS = /[\u00A0\u202F]/g;
  const VALID_NUMBER_PATTERN = /^[+-]?(?:\d+|\d{1,3}(?: \d{3})+)(?:[.,]\d+)?$/;

  function absBigInt(value) {
    return value < 0n ? -value : value;
  }

  function powerOfTen(digits) {
    return 10n ** BigInt(digits);
  }

  function normalizeInput(rawValue) {
    return String(rawValue ?? "")
      .replace(SPACE_CHARS, " ")
      .trim();
  }

  function groupThousands(integerText) {
    return integerText.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function roundDivision(numerator, denominator, mode) {
    if (denominator === 0n) {
      throw new CalculatorError("Нельзя делить на ноль.");
    }

    const negative = (numerator < 0n) !== (denominator < 0n);
    const absNumerator = absBigInt(numerator);
    const absDenominator = absBigInt(denominator);
    let quotient = absNumerator / absDenominator;
    const remainder = absNumerator % absDenominator;

    if (mode === ROUNDING_MODES.TRUNCATE) {
      return negative ? -quotient : quotient;
    }

    const doubledRemainder = remainder * 2n;

    if (mode === ROUNDING_MODES.MATHEMATICAL) {
      if (doubledRemainder >= absDenominator) {
        quotient += 1n;
      }
      return negative ? -quotient : quotient;
    }

    if (mode === ROUNDING_MODES.BANKERS) {
      if (doubledRemainder > absDenominator) {
        quotient += 1n;
      } else if (doubledRemainder === absDenominator && quotient % 2n !== 0n) {
        quotient += 1n;
      }
      return negative ? -quotient : quotient;
    }

    throw new CalculatorError("Неизвестный режим округления.");
  }

  function ensureWithinRange(value, overflowMessage = "Переполнение: результат выходит за допустимый диапазон.") {
    if (absBigInt(value) > MAX_ABS_VALUE) {
      throw new CalculatorError(overflowMessage);
    }
    return value;
  }

  function rescaleValue(value, targetDigits, mode) {
    if (targetDigits > SCALE_DIGITS) {
      return value * powerOfTen(targetDigits - SCALE_DIGITS);
    }

    if (targetDigits === SCALE_DIGITS) {
      return value;
    }

    const factor = powerOfTen(SCALE_DIGITS - targetDigits);
    return roundDivision(value, factor, mode);
  }

  function formatScaledValue(value, fractionDigits, trimTrailingZeroes = false) {
    const sign = value < 0n ? "-" : "";
    const absoluteValue = absBigInt(value);
    const factor = powerOfTen(fractionDigits);
    const integerPart = absoluteValue / factor;
    const fractionPart = absoluteValue % factor;
    const groupedIntegerPart = groupThousands(integerPart.toString());

    if (fractionDigits === 0) {
      return `${sign}${groupedIntegerPart}`;
    }

    let fractionText = fractionPart.toString().padStart(fractionDigits, "0");

    if (trimTrailingZeroes) {
      fractionText = fractionText.replace(/0+$/, "");
    }

    if (!fractionText) {
      return `${sign}${groupedIntegerPart}`;
    }

    return `${sign}${groupedIntegerPart}.${fractionText}`;
  }

  function applyOperation(left, operation, right) {
    let result;

    switch (operation) {
      case "+":
        result = left + right;
        break;
      case "-":
        result = left - right;
        break;
      case "*":
        result = roundDivision(left * right, SCALE, ROUNDING_MODES.MATHEMATICAL);
        break;
      case "/":
        if (right === 0n) {
          throw new CalculatorError("Нельзя делить на ноль.");
        }
        result = roundDivision(left * SCALE, right, ROUNDING_MODES.MATHEMATICAL);
        break;
      default:
        throw new CalculatorError(`Неизвестная операция: ${operation}`);
    }

    return ensureWithinRange(
      result,
      "Переполнение: промежуточное вычисление выходит за диапазон 1 000 000 000 000.0000000000."
    );
  }

  function evaluateByPrecedence(values, operations) {
    const collapsedValues = [values[0]];
    const collapsedOperations = [];

    for (let index = 0; index < operations.length; index += 1) {
      const operation = operations[index];
      const nextValue = values[index + 1];

      if (HIGH_PRIORITY_OPERATIONS.has(operation)) {
        const leftValue = collapsedValues.pop();
        collapsedValues.push(applyOperation(leftValue, operation, nextValue));
      } else {
        collapsedOperations.push(operation);
        collapsedValues.push(nextValue);
      }
    }

    let result = collapsedValues[0];

    for (let index = 0; index < collapsedOperations.length; index += 1) {
      result = applyOperation(result, collapsedOperations[index], collapsedValues[index + 1]);
    }

    return result;
  }

  function parseDecimal(rawValue, fieldLabel = "Число") {
    const value = normalizeInput(rawValue);

    if (!value) {
      throw new CalculatorError(`${fieldLabel}: введите число.`, { fieldLabel });
    }

    if (/[eE]/.test(value)) {
      throw new CalculatorError(`${fieldLabel}: экспоненциальная запись не поддерживается.`, { fieldLabel });
    }

    if (!VALID_NUMBER_PATTERN.test(value)) {
      throw new CalculatorError(
        `${fieldLabel}: некорректный формат числа. Используйте только цифры, один знак, корректные пробелы по разрядам и точку или запятую.`,
        { fieldLabel }
      );
    }

    const normalized = value.replace(",", ".");
    const sign = normalized.startsWith("-") ? -1n : 1n;
    const unsignedValue = /^[+-]/.test(normalized) ? normalized.slice(1) : normalized;
    const [integerPartRaw, fractionalPartRaw = ""] = unsignedValue.split(".");

    if (fractionalPartRaw.length > SCALE_DIGITS) {
      throw new CalculatorError(
        `${fieldLabel}: допускается не более ${SCALE_DIGITS} знаков после разделителя.`,
        { fieldLabel }
      );
    }

    const integerDigits = integerPartRaw.replaceAll(" ", "");
    const paddedFractionalPart = (fractionalPartRaw + "0".repeat(SCALE_DIGITS)).slice(0, SCALE_DIGITS);
    const scaledIntegerPart = BigInt(integerDigits) * SCALE;
    const scaledFractionalPart = BigInt(paddedFractionalPart || "0");
    const scaledValue = sign * (scaledIntegerPart + scaledFractionalPart);

    ensureWithinRange(
      scaledValue,
      `${fieldLabel}: число выходит за диапазон ±1 000 000 000 000.0000000000.`
    );

    return scaledValue;
  }

  function evaluateExpression({ operands, operations }) {
    if (!Array.isArray(operands) || operands.length !== 4) {
      throw new CalculatorError("Калькулятор ожидает ровно четыре операнда.");
    }

    if (!Array.isArray(operations) || operations.length !== 3) {
      throw new CalculatorError("Калькулятор ожидает ровно три операции.");
    }

    const innerResult = applyOperation(operands[1], operations[1], operands[2]);
    return evaluateByPrecedence([operands[0], innerResult, operands[3]], [operations[0], operations[2]]);
  }

  function formatComputedResult(value) {
    const roundedToDisplay = rescaleValue(value, DISPLAY_DIGITS, ROUNDING_MODES.MATHEMATICAL);
    return formatScaledValue(roundedToDisplay, DISPLAY_DIGITS, true);
  }

  function roundToInteger(value, mode) {
    return rescaleValue(value, 0, mode);
  }

  function formatRoundedInteger(value, mode) {
    return formatScaledValue(roundToInteger(value, mode), 0);
  }

  globalScope.CalculatorCore = {
    CalculatorError,
    ROUNDING_MODES,
    evaluateExpression,
    formatComputedResult,
    formatRoundedInteger,
    parseDecimal,
  };
})(globalThis);
