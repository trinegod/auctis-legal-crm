import { fixture } from '../data/fixture';
import { deepFreeze, validateFixture } from '../domain/schema';
import type {
  Assessment,
  Authority,
  Branch,
  Condition,
  DependencyEdge,
  Fixture,
  Matter,
  Question,
  SourcePassage,
} from '../domain/schema';

export interface QuestionAnalysis {
  provider: 'synthetic-fixture';
  question: Question;
  assessment: Assessment;
  conditions: Condition[];
}
export interface DecisionPath {
  provider: 'synthetic-fixture';
  branches: Branch[];
  conditions: Condition[];
  edges: DependencyEdge[];
}
export interface AuthorityDetails {
  authority: Authority;
  passages: SourcePassage[];
}

/** Read-only contract. No Python adapter, endpoint, token, or synthetic-toggle operation is implied. */
export interface ReasoningProvider {
  readonly mode: 'synthetic-fixture';
  getMatter(matterId: string): Promise<Matter>;
  getQuestionAnalysis(matterId: string, questionId: string): Promise<QuestionAnalysis>;
  getDecisionPath(matterId: string, questionId: string): Promise<DecisionPath>;
  getAuthorityDetails(authorityId: string): Promise<AuthorityDetails>;
}

export class FixtureReasoningProvider implements ReasoningProvider {
  readonly mode = 'synthetic-fixture' as const;
  private readonly data: Fixture;

  constructor(input: unknown = fixture) {
    this.data = input === fixture ? fixture : deepFreeze(validateFixture(input));
  }

  async getMatter(matterId: string): Promise<Matter> {
    if (matterId !== this.data.matter.id) throw new Error(`Unknown fixture matter: ${matterId}`);
    return this.data.matter;
  }

  async getQuestionAnalysis(matterId: string, questionId: string): Promise<QuestionAnalysis> {
    await this.getMatter(matterId);
    const question = this.data.questions.find(
      (item) => item.id === questionId && item.matterId === matterId,
    );
    if (!question) throw new Error(`Unknown question for this fixture matter: ${questionId}`);
    return {
      provider: this.mode,
      question,
      assessment: this.data.assessment,
      conditions: this.data.conditions,
    };
  }

  async getDecisionPath(matterId: string, questionId: string): Promise<DecisionPath> {
    await this.getQuestionAnalysis(matterId, questionId);
    return {
      provider: this.mode,
      branches: this.data.branches,
      conditions: this.data.conditions,
      edges: this.data.edges,
    };
  }

  async getAuthorityDetails(authorityId: string): Promise<AuthorityDetails> {
    const authority = this.data.authorities.find((item) => item.id === authorityId);
    if (!authority) throw new Error(`Unknown fixture authority: ${authorityId}`);
    return {
      authority,
      passages: this.data.passages.filter((item) => authority.passageIds.includes(item.id)),
    };
  }
}
