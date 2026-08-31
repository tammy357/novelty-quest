import { describe, expect, it } from "vitest";
import { blendNoveltyScore, literatureNoveltyScore } from "@/lib/novelty-score";

describe("literature novelty score", () => {
  it("does not collapse every full result set to 20", () => {
    const studied = literatureNoveltyScore(
      "Replacing sucrose with trehalose as a cryoprotectant will increase post-thaw viability of HeLa cells",
      [
        { title: "Trehalose in cryopreservation. Applications and mechanisms", score: 0.75, content: "Trehalose is used as a cryoprotectant for mammalian cells including HeLa." },
        { title: "Evaluation of trehalose and sucrose as cryoprotectants", score: 0.73, content: "Sucrose versus trehalose in freezing medium for cell viability." },
        { title: "Cryoprotectants and their usage in cryopreservation", score: 0.62, content: "Review of sucrose and trehalose in cryopreservation protocols." },
      ],
    );
    const absurd = literatureNoveltyScore(
      "Painting laboratory mice with edible glitter increases maze completion speed by 40%",
      [
        { title: "Mice in a labyrinth show rapid learning", score: 0.29, content: "Exploration behaviour of mice in mazes." },
        { title: "New mouse X-maze may aid Alzheimer's research", score: 0.18, content: "Maze design for rodent cognition." },
        { title: "The effect of marijuana on mice behavior", score: 0.38, content: "Drug effects on mouse locomotion." },
      ],
    );

    expect(studied).toBeLessThan(45);
    expect(absurd).toBeGreaterThan(60);
    expect(absurd - studied).toBeGreaterThan(20);
  });

  it("treats an empty evidence set as highly novel", () => {
    expect(literatureNoveltyScore("An untested claim", [])).toBeGreaterThan(80);
  });
});

describe("blendNoveltyScore", () => {
  it("raises the score when retrieved papers are not direct tests of the claim", () => {
    const blended = blendNoveltyScore({ literature: 68, judged: 80, directPriors: 0 });
    expect(blended).toBeGreaterThan(70);
  });

  it("lowers the score when several papers already ran the experiment", () => {
    const blended = blendNoveltyScore({ literature: 40, judged: 22, directPriors: 4 });
    expect(blended).toBeLessThan(40);
  });
});
