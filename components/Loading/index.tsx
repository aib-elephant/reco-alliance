const Loader = ({ label = "Loading..." }: { label?: string }) => {
  return (
    <div className="text-4xl text-blue-900 font-semibold animate-pulse flex justify-center items-center h-screen w-full">
      {label}
    </div>
  );
};

export default Loader;
