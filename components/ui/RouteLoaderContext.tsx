"use client";

import { createContext, useContext, useState } from "react";

const RouteLoaderContext = createContext({
  loading: false,
  setLoading: (loading: boolean) => {},
});

export const useRouteLoader = () => useContext(RouteLoaderContext);

export const RouteLoaderProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [loading, setLoading] = useState(false);

  return (
    <RouteLoaderContext.Provider value={{ loading, setLoading }}>
      {children}
    </RouteLoaderContext.Provider>
  );
};
