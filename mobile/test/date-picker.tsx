import { View, ViewProps } from 'react-native';

/**
 * Stand-in for @react-native-community/datetimepicker: the system date dialog
 * cannot open under Jest. Tests pick a date with
 * fireEvent(getByTestId('date-picker'), 'change', { type: 'set' }, date).
 */
export default function DatePickerStandIn({ onChange }: { onChange: unknown }) {
  // onChange is not a View prop; it is only here for fireEvent to call it.
  const props = { testID: 'date-picker', onChange } as ViewProps;
  return <View {...props} />;
}
