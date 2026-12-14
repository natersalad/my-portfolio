import "./contact.css";
import React, { useEffect, useRef, useState } from "react";
import emailjs from "@emailjs/browser";

const Contact = () => {
  const formRef = useRef();
  const [done, setDone] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [captchaOk, setCaptchaOk] = useState(false);
  const [error, setError] = useState("");
  const captchaRef = useRef();
  const widgetId = useRef(null);

  const siteKey = process.env.REACT_APP_RECAPTCHA_SITE_KEY;

  // Load Google reCAPTCHA v2 and render the checkbox into the form. EmailJS
  // picks up the g-recaptcha-response field it adds and verifies it.
  useEffect(() => {
    if (!siteKey) return;
    const render = () => {
      if (widgetId.current !== null || !captchaRef.current) return;
      widgetId.current = window.grecaptcha.render(captchaRef.current, {
        sitekey: siteKey,
        callback: () => setCaptchaOk(true),
        "expired-callback": () => setCaptchaOk(false),
        "error-callback": () => setCaptchaOk(false),
      });
    };
    if (window.grecaptcha && window.grecaptcha.render) {
      render();
      return;
    }
    window.onRecaptchaLoad = render;
    if (!document.getElementById("recaptcha-script")) {
      const script = document.createElement("script");
      script.id = "recaptcha-script";
      script.src =
        "https://www.google.com/recaptcha/api.js?onload=onRecaptchaLoad&render=explicit";
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }
  }, [siteKey]);

  const resetCaptcha = () => {
    if (window.grecaptcha && widgetId.current !== null) {
      window.grecaptcha.reset(widgetId.current);
    }
    setCaptchaOk(false);
  };

  const handleInputChange = () => {
    const name = formRef.current.elements.user_name.value;
    const subj = formRef.current.elements.user_subject.value;
    const email = formRef.current.elements.user_email.value;
    const message = formRef.current.elements.message.value;

    const isValid = name && subj && email && message;
    // Enable the button only when all input fields are filled
    setDisabled(isValid);
  };

  const handleSumbit = (e) => {
    e.preventDefault();

    // Honeypot: real visitors never see or fill this field; bots that
    // auto-fill every input do. Pretend success so they don't retry.
    if (e.target.elements.website.value) {
      setDone(true);
      return;
    }

    if (disabled && (captchaOk || !siteKey)) {
      setError("");
      emailjs
        .sendForm(
          process.env.REACT_APP_EMAILJS_SERVICE_ID,
          process.env.REACT_APP_EMAILJS_TEMPLATE_ID,
          formRef.current,
          process.env.REACT_APP_EMAILJS_USER_ID
        )
        .then(
          () => {
            setDone(true);
          },
          () => {
            setError("Something went wrong sending your message. Please try again.");
            resetCaptcha();
          }
        );
    }
  };

  return (
    <div className="c">
      <div className="c-bg"></div>
      <div className="c-wrapper">
        <div className="c-left">
          <h1 className="c-title">Lets get in contact!</h1>
        </div>
        <div className="c-right">
          <p className="c-desc">
            <b>Let me know more about you! </b>
            Send me a message using the form below!
          </p>
          <form ref={formRef} onSubmit={handleSumbit}>
            <input
              type="text"
              placeholder="Name"
              name="user_name"
              onChange={handleInputChange}
            />
            <input
              type="text"
              placeholder="Subject"
              name="user_subject"
              onChange={handleInputChange}
            />
            <input
              type="text"
              placeholder="Email"
              name="user_email"
              onChange={handleInputChange}
            />
            <textarea
              name="message"
              placeholder="Message"
              rows="5"
              onChange={handleInputChange}
            ></textarea>
            {/* Honeypot field, hidden from people and screen readers */}
            <input
              type="text"
              name="website"
              tabIndex="-1"
              autoComplete="off"
              aria-hidden="true"
              style={{ position: "absolute", left: "-10000px", width: 1, height: 1, opacity: 0 }}
            />
            {siteKey && <div ref={captchaRef} style={{ marginBottom: 16 }}></div>}
            <button
              type="submit"
              disabled={done || !disabled || (siteKey && !captchaOk)}
            >
              Submit
            </button>
            {done && (
              <div className="c-done">Thank you for your submission!</div>
            )}
            {error && <div className="c-done">{error}</div>}
          </form>
        </div>
      </div>
    </div>
  );
};

export default Contact;
