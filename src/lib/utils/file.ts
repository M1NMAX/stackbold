import {
	ALLOWED_ATTACHMENT_TYPES,
	ALLOWED_IMAGES_TYPES,
	DEFAULT_STRING_DELIMITER,
	MAX_FILE_SIZE
} from '$lib/constant/index.js';

export function getIconKey(filename: string) {
	if (isImageFile(filename)) return 'image';
	else if (isVideoFile(filename)) return 'video';
	else if (isAudioFile(filename)) return 'audio';
	else return 'text';
}

function isImageFile(name: string) {
	return /\.(jpg|jpeg|png|gif|bmp|webp|svg|ico|tiff|tif)$/i.test(name);
}

function isVideoFile(name: string) {
	return /\.(mp4|webm|ogg|mov|avi|wmv|flv|mkv|m4v|3gp|mpeg|mpg)$/i.test(name);
}

function isAudioFile(name: string) {
	return /\.(mp3|wav|ogg|m4a|aac|flac|wma|aiff|ape|opus|webm|oga)$/i.test(name);
}

export function joinFilesName(files: string[], newFile: string) {
	return [...files, newFile].join(DEFAULT_STRING_DELIMITER);
}

export function extractFilenameFromUrl(url: string, presigned: boolean = true) {
	const last = presigned ? url.lastIndexOf('?') : url.length;
	return decodeURIComponent(url.slice(url.lastIndexOf('/') + 1, last));
}
export async function uploadFileToUrl(url: string, file: File) {
	return await fetch(url, {
		method: 'PUT',
		body: file,
		headers: {
			'Content-Type': file.type
		}
	});
}

export function incrementFileName(originalName: string, existingNames: string[]) {
	const lastDotIndex = originalName.lastIndexOf('.');
	const hasExtension = lastDotIndex > 0;

	const name = hasExtension ? originalName.slice(0, lastDotIndex) : originalName;
	const ext = hasExtension ? originalName.slice(lastDotIndex) : '';

	if (!existingNames.includes(originalName)) return originalName;

	let counter = 1;
	let fileName;

	do {
		fileName = `${name} (${counter})${ext}`;
		counter++;
	} while (existingNames.includes(fileName));

	return fileName;
}

export function isImage(file: File) {
	return ALLOWED_IMAGES_TYPES.includes(file.type);
}

export function validateFile(file: File) {
	const isImg = ALLOWED_IMAGES_TYPES.includes(file.type);
	const isAttachment = ALLOWED_ATTACHMENT_TYPES.includes(file.type);

	if (!isImg && !isAttachment) {
		return `File ${file.name} has an unsupported type (${file.type || 'unknown'})`;
	}

	if (file.size > MAX_FILE_SIZE) {
		return `File ${file.name} exceeds the ${MAX_FILE_SIZE / 1024 / 1024} MB limit`;
	}

	return null;
}
