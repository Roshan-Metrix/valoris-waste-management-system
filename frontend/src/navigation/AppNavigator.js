import React, { useContext } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { NavigationContainer } from "@react-navigation/native";
import { AuthContext } from "../context/AuthContext";

// Common Screens
import HomeScreen from "../screens/HomeScreen";
import LoginScreen from "../screens/LoginScreen";
import ForgotPasswordScreen from "../screens/ForgotPasswordScreen";
import ResetPasswordScreen from "../screens/ResetPasswordScreen";
import UserScreen from "../screens/UserScreen";
import ProfileScreen from "../screens/ProfileScreen";
import ChangePasswordScreen from "../screens/ChangePasswordScreen";

// Admin Screens
import ManageStoresScreen from "../screens/Admin/ManageStoresScreen";
import ManageManagerScreen from "../screens/Admin/ManageManagerScreen";
import ManageAdminScreen from "../screens/Admin/ManageAdminScreen";
import ViewOtherAdminsScreen from "../screens/Admin/ManageAdmins/ViewOtherAdminsScreen";
import AddAdminsScreen from "../screens/Admin/ManageAdmins/AddAdminsScreen";
import ViewManagersScreen from "../screens/Admin/ManageManagers/ViewManagersScreen";
import RemoveStoresScreen from "../screens/Admin/ManageStores/RemoveStoresScreen";
import ViewAllStoresScreen from "../screens/Admin/ManageStores/ViewAllStoresScreen";
import AddManagersScreen from "../screens/Admin/ManageManagers/AddManagersScreen";
import ManageVendorScreen from "../screens/Admin/ManageVendorScreen";
import ViewVendorsScreen from "../screens/Admin/VendorManagers/ViewVendorsScreen";
import AddVendorsScreen from "../screens/Admin/VendorManagers/AddVendorsScreen";
import AddStoreScreen from "../screens/Admin/ManageStores/AddStoreScreen";
import RestrictAdminAccessScreen from "../screens/Admin/ManageAdmins/RestrictAdminAccessScreen";
import RemoveManagersScreen from "../screens/Admin/ManageManagers/RemoveManagersScreen";
import RemoveVendorsScreen from "../screens/Admin/VendorManagers/RemoveVendorsScreen";
import ManageRegionScreen from "../screens/Admin/ManageRegionScreen";
import AddRegionScreen from "../screens/Admin/ManageRegions/AddRegionScreen";
import RemoveRegionScreen from "../screens/Admin/ManageRegions/RemoveRegionScreen";
import ViewRegionScreen from "../screens/Admin/ManageRegions/ViewRegionScreen";
import EditMaterialsRateScreen from "../screens/Admin/ManageRegions/EditMaterialsRateScreen";
import DataAnalysisScreen from "../screens/Admin/DataAnalysis/DataAnalysisScreen";
import MaterialMappingScreen from "../screens/Admin/MaterialMappingScreen";
import AddMaterialMappingScreen from "../screens/Admin/ManageMappings/AddMaterialMappingScreen";
import ViewMaterialMappingScreen from "../screens/Admin/ManageMappings/ViewMaterialMappingScreen";
import RemoveMaterialMappingScreen from "../screens/Admin/ManageMappings/RemoveMaterialMappingScreen";

// Manager Screens
import ExportDataScreen from "../screens/Manager/ExportDataScreen";
import ManageStoreManagersScreen from "../screens/Manager/ManageStoreManagersScreen";
import ViewStoreManagersScreen from "../screens/Manager/ManageOtherManagers/ViewStoreManagersScreen";
import AddStoreManagersScreen from "../screens/Manager/ManageOtherManagers/AddStoreManagersScreen";
import AddTransactionScreen from "../screens/Manager/TransactionScreens/AddTransactionScreen";
import ProcessTransactionScreen from "../screens/Manager/TransactionScreens/ProcessTransactionScreen";
import CalibrationPhaseScreen from "../screens/Manager/TransactionScreens/CalibrationPhaseScreen";
import CredentialVerificationScreen from "../screens/Manager/TransactionScreens/CredentialVerificationScreen";
import BillingExportTransactionScreen from "../screens/Manager/TransactionScreens/BillingExportTransactionScreen";
import ItemsTransactionScreen from "../screens/Manager/TransactionScreens/ItemsTransactionScreen";
import LoadingScreen from "../Components/LoadingScreen";
import AddProceedTransactionScreen from "../screens/Manager/TransactionScreens/AddProceedTransactionScreen";
import ManageDataScreen from "../screens/Manager/ManageData/ManageDataScreen";
import ShowAllTransaction from "../screens/Manager/ManageData/ShowAllTransaction";
import SelectedTransactionItems from "../screens/Manager/ManageData/SelectedTransactionItems";
import AllTransactionsScreen from "../screens/Admin/ManageStores/AllTransactionsScreen";
import DeleteStoreManagersScreen from "../screens/Manager/ManageOtherManagers/DeleteStoreManagersScreen";

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { user, loading } = useContext(AuthContext);

  if (loading) return <LoadingScreen />;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <>
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
            />
            <Stack.Screen
              name="ResetPassword"
              component={ResetPasswordScreen}
            />
          </>
        ) : (
          <>
            {/* Main user home */}
            <Stack.Screen name="UserScreen" component={UserScreen} />
            <Stack.Screen name="ProfileScreen" component={ProfileScreen} />
            <Stack.Screen name="ChangePasswordScreen" component={ChangePasswordScreen} />

            {/* Admin Screens */}
            <Stack.Screen name="AddAdminsScreen" component={AddAdminsScreen} />
            <Stack.Screen name="ManageAdminScreen" component={ManageAdminScreen} />
            <Stack.Screen name="ViewOtherAdminsScreen" component={ViewOtherAdminsScreen} />
            <Stack.Screen name="RestrictAdminAccessScreen" component={RestrictAdminAccessScreen} />

            <Stack.Screen name="AddStoreScreen" component={AddStoreScreen} />
            <Stack.Screen name="ManageStoresScreen" component={ManageStoresScreen} />
            <Stack.Screen name="RemoveStoresScreen" component={RemoveStoresScreen} />
            <Stack.Screen name="ViewAllStoresScreen" component={ViewAllStoresScreen} />

            <Stack.Screen name="ManageManagerScreen" component={ManageManagerScreen} />
            <Stack.Screen name="AddManagersScreen" component={AddManagersScreen} />
            <Stack.Screen name="ViewManagersScreen" component={ViewManagersScreen} />
            <Stack.Screen name="RemoveManagersScreen" component={RemoveManagersScreen} />

            <Stack.Screen name="ManageVendorScreen" component={ManageVendorScreen} />
            <Stack.Screen name="ViewVendorsScreen" component={ViewVendorsScreen} />
            <Stack.Screen name="AddVendorsScreen" component={AddVendorsScreen} />
            <Stack.Screen name="RemoveVendorsScreen" component={RemoveVendorsScreen} />

            <Stack.Screen name="ManageRegionScreen" component={ManageRegionScreen} />
            <Stack.Screen name="AddRegionScreen" component={AddRegionScreen} />
            <Stack.Screen name="ViewRegionScreen" component={ViewRegionScreen} />
            <Stack.Screen name="RemoveRegionScreen" component={RemoveRegionScreen} />

            <Stack.Screen name="EditMaterialsRateScreen" component={EditMaterialsRateScreen} />

            <Stack.Screen name="MaterialMappingScreen" component={MaterialMappingScreen} />
            <Stack.Screen name="AddMaterialMappingScreen" component={AddMaterialMappingScreen} />
            <Stack.Screen name="ViewMaterialMappingScreen" component={ViewMaterialMappingScreen} />
            <Stack.Screen name="RemoveMaterialMappingScreen" component={RemoveMaterialMappingScreen} />

            <Stack.Screen name="DataAnalysisScreen" component={DataAnalysisScreen} />

            {/* Manager & Store Screens */}
            <Stack.Screen name="ManageDataScreen" component={ManageDataScreen} />
            <Stack.Screen name="ManageStoreManagersScreen" component={ManageStoreManagersScreen} />
            <Stack.Screen name="ExportDataScreen" component={ExportDataScreen} />
            <Stack.Screen name="AddTransactionScreen" component={AddTransactionScreen} />
            <Stack.Screen name="ViewStoreManagersScreen" component={ViewStoreManagersScreen} />
            <Stack.Screen name="AddStoreManagersScreen" component={AddStoreManagersScreen} />
            <Stack.Screen name="ProcessTransactionScreen" component={ProcessTransactionScreen} />
            <Stack.Screen name="CalibrationPhaseScreen" component={CalibrationPhaseScreen} />
            <Stack.Screen name="CredentialVerificationScreen" component={CredentialVerificationScreen} />
            <Stack.Screen name="ItemsTransactionScreen" component={ItemsTransactionScreen} />
            <Stack.Screen name="BillingExportTransactionScreen" component={BillingExportTransactionScreen} />
            <Stack.Screen name="AddProceedTransactionScreen" component={AddProceedTransactionScreen} />
            <Stack.Screen name="ShowAllTransaction" component={ShowAllTransaction} />
            <Stack.Screen name="SelectedTransactionItems" component={SelectedTransactionItems} />
            <Stack.Screen name="AllTransactionsScreen" component={AllTransactionsScreen} />
            <Stack.Screen name="DeleteStoreManagersScreen" component={DeleteStoreManagersScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

