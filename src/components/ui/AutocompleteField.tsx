import React from 'react';
import BaseAutocompleteField from '../AutocompleteField';

// The shared AutocompleteField: its suggestions float over the form, above the
// field while the keyboard is up. Its field is gandini's TextField, so it
// already wears the app's one field look.
export default function AutocompleteField(props: React.ComponentProps<typeof BaseAutocompleteField>) {
  return <BaseAutocompleteField {...props} />;
}
