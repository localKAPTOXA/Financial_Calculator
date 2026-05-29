const STUDENT_INFO = {
  fullName: "Подберезский Кирилл Александрович",
  course: "3 курс",
  group: "2 группа",
  year: "2026",
};

function startBrowserApp() {
  const calculatorCore = globalThis.CalculatorCore;

  if (!calculatorCore) {
    console.error("CalculatorCore is not available.");
    return;
  }

  const {
    CalculatorError,
    ROUNDING_MODES,
    evaluateExpression,
    formatComputedResult,
    formatRoundedInteger,
    parseDecimal,
  } = calculatorCore;

  const form = document.querySelector("[data-calculator-form]");
  const operandInputs = [...document.querySelectorAll("[data-operand]")];
  const operationInputs = [...document.querySelectorAll("[data-operation]")];
  const resultOutput = document.querySelector("[data-result-output]");
  const roundedOutput = document.querySelector("[data-rounded-output]");
  const statusBox = document.querySelector("[data-status]");
  const statusTitle = document.querySelector("[data-status-title]");
  const statusText = document.querySelector("[data-status-text]");
  const roundingInputs = [...document.querySelectorAll("[data-rounding]")];
  const studentInfoNodes = {
    fullName: document.querySelector("[data-student-full-name]"),
    course: document.querySelector("[data-student-course]"),
    group: document.querySelector("[data-student-group]"),
    year: document.querySelector("[data-student-year]"),
  };

  let lastComputedValue = null;

  function fillStudentInfo() {
    studentInfoNodes.fullName.textContent = STUDENT_INFO.fullName;
    studentInfoNodes.course.textContent = STUDENT_INFO.course;
    studentInfoNodes.group.textContent = STUDENT_INFO.group;
    studentInfoNodes.year.textContent = STUDENT_INFO.year;
  }

  function getSelectedRoundingMode() {
    const selected = roundingInputs.find((input) => input.checked);
    return selected ? selected.value : ROUNDING_MODES.MATHEMATICAL;
  }

  function clearFieldMarks() {
    operandInputs.forEach((input) => input.classList.remove("field-input--error"));
  }

  function showStatus(kind, title, text) {
    statusBox.hidden = false;
    statusBox.dataset.kind = kind;
    statusTitle.textContent = title;
    statusText.textContent = text;
  }

  function clearStatus() {
    statusBox.hidden = true;
    statusBox.dataset.kind = "";
    statusTitle.textContent = "";
    statusText.textContent = "";
  }

  function resetOutputs() {
    resultOutput.textContent = "—";
    roundedOutput.textContent = "—";
    lastComputedValue = null;
  }

  function updateRoundedOutput() {
    if (lastComputedValue === null) {
      roundedOutput.textContent = "—";
      return;
    }

    roundedOutput.textContent = formatRoundedInteger(lastComputedValue, getSelectedRoundingMode());
  }

  function markFieldByLabel(fieldLabel) {
    const match = fieldLabel.match(/\d+/);

    if (!match) {
      return;
    }

    const fieldIndex = Number(match[0]) - 1;
    const field = operandInputs[fieldIndex];

    if (field) {
      field.classList.add("field-input--error");
      field.focus();
      field.select();
    }
  }

  function fillEmptyOperandsWithZero() {
    operandInputs.forEach((input) => {
      if (input.value.trim() === "") {
        input.value = "0";
      }
    });
  }

  function handleCalculation(event) {
    event.preventDefault();
    clearFieldMarks();
    clearStatus();
    fillEmptyOperandsWithZero();

    try {
      const operands = operandInputs.map((input, index) => parseDecimal(input.value, `Число ${index + 1}`));
      const operations = operationInputs.map((input) => input.value);
      const computedValue = evaluateExpression({ operands, operations });

      lastComputedValue = computedValue;
      resultOutput.textContent = formatComputedResult(computedValue);
      updateRoundedOutput();
      showStatus(
        "success",
        "Расчёт выполнен",
        "Промежуточные вычисления округляются до 10 знаков, итоговый вывод — до 6 знаков после точки."
      );
    } catch (error) {
      resetOutputs();

      if (error instanceof CalculatorError) {
        if (error.fieldLabel) {
          markFieldByLabel(error.fieldLabel);
        }
        showStatus("error", "Ошибка вычисления", error.message);
        return;
      }

      showStatus("error", "Непредвиденная ошибка", "Не удалось выполнить расчёт. Проверьте введённые данные.");
      throw error;
    }
  }

  function handleReset() {
    clearFieldMarks();
    clearStatus();
    resetOutputs();
  }

  function attachListeners() {
    form.addEventListener("submit", handleCalculation);
    form.addEventListener("reset", handleReset);

    operandInputs.forEach((input) => {
      input.addEventListener("input", () => {
        input.classList.remove("field-input--error");
        resetOutputs();
        clearStatus();
      });
    });

    operationInputs.forEach((input) => {
      input.addEventListener("change", () => {
        resetOutputs();
        clearStatus();
      });
    });

    roundingInputs.forEach((input) => {
      input.addEventListener("change", updateRoundedOutput);
    });
  }

  fillStudentInfo();
  attachListeners();
  resetOutputs();
}

function runInNode() {
  console.log("app.js — это браузерный скрипт интерфейса.");
  console.log("Для запуска калькулятора откройте index.html в браузере.");
  console.log("Для проверки вычислительного ядра можно выполнить: node verify.mjs");
}

if (typeof document === "undefined") {
  runInNode();
} else {
  startBrowserApp();
}
