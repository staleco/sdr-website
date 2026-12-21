import styles from "./clerk-appearance.module.css";

const authForm = {
  elements: {
    rootBox: styles.root,
    cardBox: styles.box,
    card: styles.card,
    headerTitle: styles.title,
    headerSubtitle: styles.subtitle,
    main: styles.stack,
    form: styles.stack,
    formField: styles.field,
    formFieldInput: styles.input,
    formFieldLabel: styles.label,
    formFieldErrorText: styles.error,
    otpCodeFieldInput: styles.code,
    socialButtonsBlockButton: styles.social,
    socialButtonsBlockButtonText: styles.label,
    socialButtonsProviderIcon__github: styles.githubIcon,
    dividerLine: styles.rule,
    dividerText: styles.muted,
    formButtonPrimary: styles.primary,
    buttonArrowIcon: styles.arrow,
    footer: styles.footer,
    footerActionText: styles.muted,
    footerActionLink: styles.link,
    formFieldAction: styles.link,
  },
};

export const appearance = {
  cssLayerName: "clerk",
  layout: { logoPlacement: "none", socialButtonsVariant: "blockButton" },
  variables: {
    fontFamily: "var(--sdr-font-sans)",
    colorPrimary: "var(--sdr-color-accent-ink)",
    colorPrimaryForeground: "var(--sdr-color-bg)",
    colorBackground: "var(--sdr-color-auth-card)",
    colorForeground: "var(--sdr-color-text)",
    colorNeutral: "var(--sdr-color-text)",
    colorMuted: "var(--sdr-color-surface)",
    colorMutedForeground: "var(--sdr-color-text-secondary)",
    colorInput: "var(--sdr-color-auth-input)",
    colorInputForeground: "var(--sdr-color-text)",
    colorDanger: "var(--sdr-color-danger)",
    colorBorder: "var(--sdr-color-border)",
    colorRing: "var(--sdr-color-accent-ink)",
    borderRadius: "var(--sdr-radius-sm)",
  },
  signIn: authForm,
  signUp: authForm,
} as const;

export const localization = {
  signIn: {
    start: {
      title: "Welcome back",
      subtitle: "Sign in to your SDR account.",
      actionText: "Don’t have an account?",
      actionLink: "Sign up",
    },
  },
  signUp: {
    start: {
      title: "Create account",
      subtitle: "Get started with SDR.",
      actionText: "Already have an account?",
      actionLink: "Sign in",
    },
  },
};
