import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import emailjs from "@emailjs/browser";
import Contact from "./Contact";

vi.mock("@emailjs/browser", () => ({ default: { sendForm: vi.fn() } }));

let callbacks;
beforeEach(() => {
  vi.stubEnv("VITE_RECAPTCHA_SITE_KEY", "test-site-key");
  vi.stubEnv("VITE_EMAILJS_SERVICE_ID", "test-service");
  vi.stubEnv("VITE_EMAILJS_TEMPLATE_ID", "test-template");
  vi.stubEnv("VITE_EMAILJS_USER_ID", "test-public-key");
  emailjs.sendForm.mockReset().mockResolvedValue({ text: "OK" });
  window.grecaptcha = {
    render: vi.fn((container, options) => {
      callbacks = options;
      const response = document.createElement("textarea");
      response.name = "g-recaptcha-response";
      response.value = "test-token";
      container.appendChild(response);
      return 0;
    }),
    reset: vi.fn(),
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  delete window.grecaptcha;
  delete window.onRecaptchaLoad;
  document.getElementById("recaptcha-script")?.remove();
});

function fillForm() {
  for (const [placeholder, value] of [
    ["Name", "Test sender"], ["Subject", "Test subject"],
    ["Email", "sender@example.com"], ["Message", "Test message"],
  ]) fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
}
function solveCaptcha() { act(() => callbacks.callback("test-token")); }

describe("Vite contact integration", () => {
  it("requires all fields and a solved captcha, even for direct form submission", () => {
    const { container } = render(<Contact />);
    expect(screen.getByRole("button")).toBeDisabled();
    fillForm();
    expect(screen.getByRole("button")).toBeDisabled();
    fireEvent.submit(container.querySelector("form"));
    expect(emailjs.sendForm).not.toHaveBeenCalled();
    solveCaptcha();
    expect(screen.getByRole("button")).toBeEnabled();
  });

  it("passes Vite env values and the captcha response to EmailJS", async () => {
    render(<Contact />);
    fillForm(); solveCaptcha();
    fireEvent.click(screen.getByRole("button"));
    await screen.findByText("Thank you for your submission!");
    const [service, template, form, key] = emailjs.sendForm.mock.calls[0];
    expect([service, template, key]).toEqual(["test-service", "test-template", "test-public-key"]);
    expect(new FormData(form).get("g-recaptcha-response")).toBe("test-token");
    expect(new FormData(form).get("user_email")).toBe("sender@example.com");
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("drops honeypot submissions without calling EmailJS", async () => {
    const { container } = render(<Contact />);
    fillForm(); solveCaptcha();
    fireEvent.change(container.querySelector('[name="website"]'), { target: { value: "spam" } });
    fireEvent.click(screen.getByRole("button"));
    await screen.findByText("Thank you for your submission!");
    expect(emailjs.sendForm).not.toHaveBeenCalled();
  });

  it.each(["expired-callback", "error-callback"])("locks the form on %s", (callback) => {
    render(<Contact />);
    fillForm(); solveCaptcha();
    act(() => callbacks[callback]());
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("shows send errors and requires a fresh captcha before retry", async () => {
    emailjs.sendForm.mockRejectedValueOnce(new Error("Rejected"));
    render(<Contact />);
    fillForm(); solveCaptcha();
    fireEvent.click(screen.getByRole("button"));
    await screen.findByText(/Something went wrong/);
    await waitFor(() => expect(window.grecaptcha.reset).toHaveBeenCalledWith(0));
    expect(screen.getByRole("button")).toBeDisabled();
    solveCaptcha();
    fireEvent.click(screen.getByRole("button"));
    await screen.findByText("Thank you for your submission!");
    expect(emailjs.sendForm).toHaveBeenCalledTimes(2);
  });

  it("loads Google's script once and mounts in StrictMode", () => {
    delete window.grecaptcha;
    render(<React.StrictMode><Contact /></React.StrictMode>);
    expect(document.querySelectorAll("#recaptcha-script")).toHaveLength(1);
    expect(document.querySelector("#recaptcha-script").src).toContain("render=explicit");
    window.grecaptcha = { render: vi.fn(() => 0) };
    act(() => window.onRecaptchaLoad());
    expect(window.grecaptcha.render).toHaveBeenCalledTimes(1);
    expect(window.grecaptcha.render.mock.calls[0][1].sitekey).toBe("test-site-key");
  });
});
