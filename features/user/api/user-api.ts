import {
  profileGetProfile,
  profileUpdateProfile,
  profileUploadAvatar,
  profileRemoveAvatar,
} from "@/shared/api/generated/profile/profile";
import type {
  AvatarUploadResponse,
  ProfileRead,
  ProfileUpdate,
  ProfileUpdateResponse,
} from "@/shared/api/generated/models";

export type Profile = ProfileRead;
export type ProfileUpdateRequest = ProfileUpdate;
export type { ProfileUpdateResponse, AvatarUploadResponse };

export const getProfile = () => profileGetProfile();

export const updateProfile = (data: ProfileUpdate) => profileUpdateProfile(data);

export const uploadAvatar = (file: File) =>
  profileUploadAvatar({ avatar: file });

export const deleteAvatar = () => profileRemoveAvatar();

export const profileApi = {
  get: getProfile,
  getProfile,
  update: updateProfile,
  updateProfile,
  uploadAvatar,
  deleteAvatar,
};
