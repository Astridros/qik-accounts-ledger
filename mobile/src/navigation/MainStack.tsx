import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SignOutButton } from '../components/organisms/SignOutButton';
import { AccountDetailScreen } from '../screens/AccountDetailScreen';
import { AccountsScreen } from '../screens/AccountsScreen';
import { NewAccountScreen } from '../screens/NewAccountScreen';
import { NewTransactionScreen } from '../screens/NewTransactionScreen';
import { ACTIONS } from '../utils/labels';
import { MainStackParamList } from './types';

const Stack = createNativeStackNavigator<MainStackParamList>();

export function MainStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="Accounts"
        component={AccountsScreen}
        options={{ title: 'Mis cuentas', headerRight: SignOutButton }}
      />
      <Stack.Screen
        name="NewAccount"
        component={NewAccountScreen}
        options={{ title: ACTIONS.newAccount }}
      />
      <Stack.Screen
        name="AccountDetail"
        component={AccountDetailScreen}
        options={{ title: 'Detalle de cuenta' }}
      />
      <Stack.Screen
        name="NewTransaction"
        component={NewTransactionScreen}
        options={{ title: ACTIONS.newTransaction }}
      />
    </Stack.Navigator>
  );
}
