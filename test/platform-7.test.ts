import { expect, expectTypeOf, spyOn, test } from "bun:test";
import { Resources } from "@jive-sh/workflow-platform";
import { Effect, Option } from "effect";
import { classifierClient, type ClassificationFailed, type ClassifierUnavailable } from "../client/index";

const client = classifierClient({ resource: "skillJudge" });
const input = {
  state: { text: "Use the documented API." },
  questions: {
    applicable: { type: "noul", instructions: { question: "Does this apply?" } },
    route: { type: "choice", instructions: "Which route?", criteria: { keep: Option.none(), revise: Option.some("Needs changes") } },
  },
} as const;

test("propagates ResourceCallRefused unchanged after one call without contacting a provider", async () => {
  const fetch = spyOn(globalThis, "fetch").mockRejectedValue(new Error("unexpected provider request"));
  try {
    const refusal = new Resources.ResourceCallRefused({
      resource: "skillJudge",
      call: "classifiers.classify",
      refusal: { tag: "OutsideStepAccess", message: "resource not granted" },
    });
    let calls = 0;
    const call: Resources.IResources["call"] = function* () {
      calls++;
      return yield* Effect.fail(refusal);
    };
    const reply = await Effect.runPromise(Effect.flip(client.ask(input).pipe(Effect.provideService(Resources.Resources, { call }))));
    expectTypeOf(reply).toEqualTypeOf<Resources.ResourceCallFailed | Resources.ResourceCallRefused | ClassificationFailed | ClassifierUnavailable>();
    expect(reply).toBe(refusal);
    expect(calls).toBe(1);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});
