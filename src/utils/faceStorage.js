// Face database stored in browser localStorage

export const saveFaceData = (data) => {
  localStorage.setItem("faceDB", JSON.stringify(data));
};

export const loadFaceData = () => {
  const data = localStorage.getItem("faceDB");
  return data ? JSON.parse(data) : [];
};

export const clearFaceData = () => {
  localStorage.removeItem("faceDB");
};
