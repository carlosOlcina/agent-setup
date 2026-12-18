import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { it } from "node:test";
import { formatValidationReport, validateHarness } from "@repo/agent-conf";
import {
  createValidProjectFixture,
  removeTempDir,
  writeFixtureFile,
} from "./helpers.ts";

const feature = {
  title: "Output language",
  description: "Test SDD output language",
  sdd: true,
  status: "done",
  acceptance_criteria: ["The project validator accepts valid output"],
};

const spanishRequirements = `# Requisitos

- **R1:** El sistema DEBERÁ guardar la selección.
- **R2:** CUANDO termine la operación, el sistema DEBERÁ mostrar el resultado.
- **R3:** MIENTRAS la cola esté activa, el sistema DEBERÁ conservar el orden.
- **R4:** DONDE exista una preferencia, el sistema NO DEBERÁ sobrescribirla.
- **R5:** SI falla el almacenamiento, ENTONCES el sistema DEBERÁ informar del error.
`;

const englishDesign = `# Design
## Affected Files
- src/service.ts
## Contract
- Service returns a result.
## Error Handling
- An error reports invalid input.
## Discarded Alternatives
- Deferred reports hide failures.
`;

const spanishDesign = `# Diseño
## Archivos
- src/service.ts
## Contrato
- El servicio devuelve un resultado.
## Gestión de errores
- Indica si el dato no es válido.
## Alternativas descartadas
- Aplazar el aviso oculta el fallo.
`;

it("validates Spanish EARS and legacy English specs under either project default (R6, R7)", () => {
  const rootDir = createValidProjectFixture({
    features: [
      { ...feature, name: "english-feature" },
      { ...feature, name: "spanish-feature", sdd_language: "es" },
    ],
  });
  try {
    writeFixtureFile(
      rootDir,
      "specs/english-feature/requirements.md",
      "- **R1:** The system SHALL save output.\n",
    );
    writeFixtureFile(rootDir, "specs/english-feature/design.md", englishDesign);
    writeFixtureFile(
      rootDir,
      "specs/english-feature/tasks.md",
      "# Tasks\n\n- [x] T1 Save output. (Covers: R1)\n",
    );
    writeFixtureFile(
      rootDir,
      "specs/spanish-feature/requirements.md",
      spanishRequirements,
    );
    writeFixtureFile(rootDir, "specs/spanish-feature/design.md", spanishDesign);
    writeFixtureFile(
      rootDir,
      "specs/spanish-feature/tasks.md",
      "# Tareas\n\n- [x] T1 Implementar la operación. (Cubre: R1, R2, R3, R4, R5)\n",
    );
    for (const outputLanguage of ["en", "es"]) {
      writeFixtureFile(
        rootDir,
        "sdd.config.json",
        JSON.stringify({ outputLanguage }),
      );
      const result = validateHarness({ mode: "project", rootDir });
      assert.equal(result.valid, true, formatValidationReport(result));
    }

    writeFixtureFile(
      rootDir,
      "specs/spanish-feature/requirements.md",
      spanishRequirements
        .replace("**R2:**", "**R1:**")
        .replace(
          "conservar el orden",
          "conservar el orden y DEBERÁ registrar un aviso",
        )
        .replace("informar del error", "indicar si se podría reintentar"),
    );
    writeFixtureFile(
      rootDir,
      "specs/spanish-feature/tasks.md",
      "# Tareas\n\n- [x] T1 Implementar la operación. (Cubre: R9)\n",
    );
    const invalid = validateHarness({ mode: "project", rootDir });
    for (const message of [
      /duplicate requirement/i,
      /exactly one uppercase/i,
      /ambiguous verb/i,
      /R9/,
    ]) {
      assert.ok(
        invalid.issues.some((issue) => message.test(issue.message)),
        formatValidationReport(invalid),
      );
    }
  } finally {
    removeTempDir(rootDir);
  }
});

it("reports invalid project and feature output language settings at their paths (R8)", () => {
  const rootDir = createValidProjectFixture({
    features: [
      {
        ...feature,
        name: "bad-language",
        status: "pending",
        sdd_language: null,
      },
    ],
  });
  try {
    const configPath = "sdd.config.json";
    for (const content of ["{", "{}", '{"outputLanguage":"fr"}']) {
      writeFixtureFile(rootDir, configPath, content);
      const result = validateHarness({ mode: "project", rootDir });
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "SDD_LANGUAGE_INVALID" &&
            issue.filePath === configPath,
        ),
      );
      assert.ok(
        result.issues.some(
          (issue) =>
            issue.code === "SDD_LANGUAGE_INVALID" &&
            issue.filePath === "feature_list.json" &&
            issue.message.includes("bad-language"),
        ),
      );
    }
    const absoluteConfig = path.join(rootDir, configPath);
    fs.unlinkSync(absoluteConfig);
    fs.mkdirSync(absoluteConfig);
    const result = validateHarness({ mode: "project", rootDir });
    assert.ok(
      result.issues.some(
        (issue) =>
          issue.code === "SDD_LANGUAGE_INVALID" &&
          issue.filePath === configPath,
      ),
    );
  } finally {
    removeTempDir(rootDir);
  }
});
