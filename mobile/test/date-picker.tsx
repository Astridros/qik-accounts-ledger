import { View, ViewProps } from 'react-native';

interface DatePickerStandInProps {
  onValueChange: unknown;
  onDismiss: unknown;
}

/**
 * Stand-in for @react-native-community/datetimepicker: the system date picker
 * cannot open under Jest. Tests pick a date with
 * fireEvent(getByTestId('date-picker'), 'valueChange', {}, date) and cancel
 * with fireEvent(getByTestId('date-picker'), 'dismiss').
 */
export default function DatePickerStandIn({
  onValueChange,
  onDismiss,
}: DatePickerStandInProps) {
  // The callbacks are not View props; they are only here for fireEvent.
  const props = {
    testID: 'date-picker',
    onValueChange,
    onDismiss,
  } as ViewProps;
  return <View {...props} />;
}
