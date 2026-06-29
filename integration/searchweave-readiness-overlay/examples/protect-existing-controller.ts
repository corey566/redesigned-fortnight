import { Body, Controller, Post } from "@nestjs/common";
import {
  RequiresCapabilities,
} from "../api/src/platform/readiness/requires-capabilities.decorator";

@Controller("crawler")
export class CrawlerController {
  @Post("runs")
  @RequiresCapabilities("crawler")
  startRun(@Body() body: { url: string }) {
    return {
      accepted: true,
      url: body.url,
    };
  }
}

@Controller("analysis")
export class AnalysisController {
  @Post("competitors")
  @RequiresCapabilities(
    "crawler",
    "competitorAnalysis",
    "aiGeneration",
  )
  startComparison() {
    return {
      accepted: true,
    };
  }
}

@Controller("deployments")
export class DeploymentController {
  @Post()
  @RequiresCapabilities(
    "externalDeployment",
    "domainManagement",
    "cloudflare",
  )
  createDeployment() {
    return {
      accepted: true,
    };
  }
}
