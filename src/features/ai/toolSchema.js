// Read a tool's schemas so the flow builder can SUGGEST fields (no manual typing / typos).

// A tool's input fields (from its input_schema): name + whether required. Used to auto-list a TOOL
// step's inputs so the admin only chooses where each value comes from.
export function toolInputFields(inputSchemaJson) {
  try {
    const schema = JSON.parse(inputSchemaJson || '{}')
    const props = schema.properties || {}
    const required = new Set(schema.required || [])
    return Object.keys(props).map((name) => ({
      name,
      required: required.has(name),
      type: props[name]?.type,
      format: props[name]?.format,
      enumValues: props[name]?.enum,
      description: props[name]?.description,
      default: props[name]?.default,
    }))
  } catch {
    return []
  }
}

// A tool's output item fields (from its output_schema, after result_path): the field names a SELECT can
// show as label / save as value. Handles both an array-of-objects and a single object schema.
export function toolOutputFields(outputSchemaJson) {
  try {
    const schema = JSON.parse(outputSchemaJson || '{}')
    const item = schema.type === 'array' ? schema.items : schema
    return Object.keys(item?.properties || {})
  } catch {
    return []
  }
}
