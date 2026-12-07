import React from 'react';
import BaseMakeModelFields from '../MakeModelFields';

// The shared MakeModelFields: the same pair, built on its AutocompleteField,
// which keeps the suggestions above the keyboard inside a FormScrollView.
// Its fields are gandini's TextField, so they already wear the app's one
// field look.
export default function MakeModelFields(props: React.ComponentProps<typeof BaseMakeModelFields>) {
  return <BaseMakeModelFields {...props} />;
}
