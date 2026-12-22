/** Where an entry comes from: the engine itself or the public mudlib. */
export type DatasetCategory = 'core' | 'mudlib';

export interface ParameterInfo {
  name: string;
  type: string;
  description: string;
  optional?: boolean;
}

export interface FunctionSignature {
  name: string;
  signature: string;
  description: string;
  parameters: ParameterInfo[];
  returns: string;
  category: DatasetCategory;
  deprecated?: boolean;
  example?: string;
  /** Accepts any number of arguments beyond the declared ones. */
  variadic?: boolean;
  /**
   * The parameter list was generated from an API listing, so optional and
   * variadic parameters may be missing. The linter does not count arguments
   * against it.
   */
  approximate?: boolean;
}

export interface PropertyInfo {
  name: string;
  type: string;
  description: string;
  readonly?: boolean;
  category: DatasetCategory;
}

export interface GlobalVariable {
  name: string;
  type: string;
  description: string;
  readonly?: boolean;
  category: DatasetCategory;
}

export interface EventInfo {
  name: string;
  description: string;
  parameters: ParameterInfo[];
  scope: 'server' | 'client' | 'both';
  category: DatasetCategory;
}

export interface GuiControlType {
  name: string;
  description: string;
  inherits?: string;
  properties: PropertyInfo[];
  methods: FunctionSignature[];
  events: EventInfo[];
}

export interface GuiEntryType {
  name: string;
  description: string;
  inherits?: string;
  properties: PropertyInfo[];
  methods: FunctionSignature[];
}
