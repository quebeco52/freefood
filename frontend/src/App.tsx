import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { DemoUserProvider } from './context/DemoUserContext';
import { HomePage } from './pages/HomePage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { ListingFormPage } from './pages/ListingFormPage';

export default function App() {
  return (
    <DemoUserProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route
              path="listings/new"
              element={<ListingFormPage mode="create" />}
            />
            <Route path="listings/:id" element={<ListingDetailPage />} />
            <Route
              path="listings/:id/edit"
              element={<ListingFormPage mode="edit" />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </DemoUserProvider>
  );
}
