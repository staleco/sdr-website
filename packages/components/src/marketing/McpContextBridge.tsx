import styles from "./McpContextBridge.module.css";
import accentMcpBridge from "./assets/accent-mcp-bridge.svg";

export function McpContextBridge() {
  return (
    <div
      className={styles.bridge}
      role="img"
      aria-label="AI agent to SDR record via scoped MCP spec to code"
    >
      <img className={styles.frame} src={accentMcpBridge} alt="" aria-hidden="true" />
      <span className={`${styles.label} ${styles.agent}`}>AI AGENT</span>
      <span className={`${styles.label} ${styles.record}`}>SDR RECORD</span>
      <span className={styles.spec}>SCOPED MCP SPEC</span>
      <span className={`${styles.label} ${styles.code}`}>CODE</span>
    </div>
  );
}
