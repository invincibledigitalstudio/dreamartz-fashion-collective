import { act, fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JoinPage } from "./join";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke }, auth: { resend: vi.fn() } } }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: null }) }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => () => ({ useSearch: () => ({ type: "brand" }) }), Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));
vi.mock("@/components/site/PageHero", () => ({ PageHero: () => null }));

function fill() {
  render(<JoinPage />);
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Registration Test" } });
  fireEvent.change(screen.getByLabelText("City"), { target: { value: "Mumbai" } });
  fireEvent.change(screen.getByLabelText("State / Union Territory"), { target: { value: "Maharashtra" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "registration-test@example.invalid" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "TestOnly2026" } });
  return screen.getByRole("button", { name: "Create my account" });
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("registration submissions", () => {
  it("disables submission while waiting and prevents duplicate requests", async () => {
    let resolve: (value: unknown) => void = () => undefined;
    invoke.mockImplementation(() => new Promise(r => { resolve = r; }));
    const submit = fill();
    fireEvent.click(submit);
    expect(submit).toBeDisabled();
    const form = submit.closest("form");
    if (!form) throw new Error("Missing form");
    fireEvent.submit(form);
    expect(invoke).toHaveBeenCalledTimes(1);
    await act(async () => resolve({ data: null, error: new Error("failure") }));
    await waitFor(() => expect(submit).not.toBeDisabled());
  });
  it("keeps the form available after a failed signup", async () => {
    invoke.mockResolvedValue({ data: { accepted: false }, error: new Error("provider failure") });
    const submit = fill(); fireEvent.click(submit);
    await waitFor(() => expect(submit).not.toBeDisabled());
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Email")).toHaveValue("registration-test@example.invalid");
  });
  it("only finishes the form after a confirmed created-user receipt", async () => {
    invoke.mockResolvedValue({ data: { accepted: true, user_created: true }, error: null });
    const submit = fill(); fireEvent.click(submit);
    await waitFor(() => expect(screen.queryByLabelText("Password")).toBeNull());
    expect(invoke).toHaveBeenCalledTimes(1);
  });
});