import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export const INTEGRATION_STATUS_PROVIDER =
  Symbol("INTEGRATION_STATUS_PROVIDER");

export interface IntegrationStatus {
  configured: boolean;
  healthy: boolean;
  message: string;
}

export interface IntegrationStatusProvider {
  getStatus(key: string): Promise<IntegrationStatus>;
}

function hasValue(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

@Injectable()
export class EnvironmentIntegrationStatusProvider
  implements IntegrationStatusProvider
{
  constructor(private readonly config: ConfigService) {}

  async getStatus(key: string): Promise<IntegrationStatus> {
    switch (key) {
      case "ai": {
        const ollamaReady =
          hasValue(this.config.get<string>("OLLAMA_BASE_URL")) &&
          hasValue(this.config.get<string>("OLLAMA_MODEL"));

        const openAiReady = hasValue(
          this.config.get<string>("OPENAI_API_KEY"),
        );

        return ollamaReady || openAiReady
          ? {
              configured: true,
              healthy: true,
              message: ollamaReady
                ? "Local AI is configured."
                : "OpenAI is configured.",
            }
          : {
              configured: false,
              healthy: false,
              message:
                "Configure either Ollama or an OpenAI API key.",
            };
      }

      case "cloudflare": {
        const configured = hasValue(
          this.config.get<string>("CLOUDFLARE_API_TOKEN"),
        );

        return {
          configured,
          healthy: configured,
          message: configured
            ? "A Cloudflare token is configured."
            : "Connect a Cloudflare account before using domain automation.",
        };
      }

      case "externalServer": {
        const configured =
          hasValue(
            this.config.get<string>("EXTERNAL_SERVER_AGENT_URL"),
          ) &&
          hasValue(
            this.config.get<string>("EXTERNAL_SERVER_AGENT_TOKEN"),
          );

        return {
          configured,
          healthy: configured,
          message: configured
            ? "An external deployment agent is configured."
            : "Connect an external server or deployment agent.",
        };
      }

      case "publishing": {
        const enabled = ["1", "true", "yes", "on"].includes(
          (
            this.config.get<string>("PUBLISHING_ENABLED") ?? ""
          ).toLowerCase(),
        );

        return {
          configured: enabled,
          healthy: enabled,
          message: enabled
            ? "Publishing is enabled."
            : "Publishing has not been enabled.",
        };
      }

      case "google": {
        const configured =
          hasValue(this.config.get<string>("GOOGLE_CLIENT_ID")) &&
          hasValue(this.config.get<string>("GOOGLE_CLIENT_SECRET")) &&
          hasValue(this.config.get<string>("GOOGLE_REDIRECT_URI"));

        return {
          configured,
          healthy: configured,
          message: configured
            ? "Google OAuth is configured."
            : "Google OAuth credentials are incomplete.",
        };
      }

      case "backupStorage": {
        const configured = hasValue(
          this.config.get<string>("BACKUP_STORAGE_URL"),
        );

        return {
          configured,
          healthy: configured,
          message: configured
            ? "Backup storage is configured."
            : "Configure a backup destination.",
        };
      }

      default:
        return {
          configured: false,
          healthy: false,
          message: `No status provider is registered for ${key}.`,
        };
    }
  }
}
