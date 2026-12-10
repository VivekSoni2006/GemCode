import projectModel from "../models/project.model.js";
import mongoose from "mongoose";


const createProject = async ({name , userId}) => {

    if(!name) {
        throw new Error("name is required");
    }
    if(!userId) {
        throw new Error("user is required");
    }

    let project;
    try {
        project = await projectModel.create({
            name,
            users: [ userId ]
        });
    } catch (error) {
        if (error.code === 11000) {
            throw new Error('Project name already exists');
        }
        throw error;
    }

    return project;

}

const getAllProjectByUserId = async({userId}) => {
    if (!userId) {
        throw new Error("userId is required")
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new Error("Invalid userId")
    }

    const allUserProject = await projectModel.find({
        users : userId
    })

    return allUserProject;
}

const addUsersToProject = async({projectId , users , userId}) => {
    if(!projectId) {
        throw new Error("projectId is required");
    }

    if(!mongoose.Types.ObjectId.isValid(projectId)) {
        throw new Error("projectId is invalid");
    }

    if(!users) {
        throw new Error("users array is required");
    }

    if(!Array.isArray(users) || users.some(userId => !mongoose.Types.ObjectId.isValid(userId))) {
        throw new Error("Invalid userId(s) in users array")
    }

    if (!userId) {
        throw new Error("userId is required")
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new Error("Invalid userId")
    }

    const project = await projectModel.findOne({
        _id: projectId,
        users: userId
    })

    if (!project) {
        throw new Error("User not belong to this project")
    }

    const updatedProject = await projectModel.findByIdAndUpdate({
        _id : projectId
    } , {
        $addToSet : {
            users : {
                $each : users
            }
        }
    } , {
        new : true
    })

    return updatedProject;
}

const getProjectById = async({projectId, userId}) => {
    if(!projectId) {
        throw new Error("projectId is required")
    }

    if(!mongoose.Types.ObjectId.isValid(projectId)) {
        throw new Error("Invalid ProjectId");
    }

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
        throw new Error("Valid userId is required");
    }

    const project = await projectModel.findOne({
        _id: projectId,
        users: userId
    }).populate("users")

    return project;
}

const updateFileTree = async({projectId , fileTree, userId}) => {
    if (!projectId) {
        throw new Error("projectId is required")
    }

    if (!mongoose.Types.ObjectId.isValid(projectId)) {
        throw new Error("Invalid projectId")
    }

    if (!fileTree) {
        throw new Error("fileTree is required")
    }

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
        throw new Error("Valid userId is required");
    }

    const project = await projectModel.findOneAndUpdate({
        _id: projectId,
        users: userId
    }, {
        fileTree
    }, {
        new: true
    })

    return project;
}

const removeUserFromProject = async({projectId , users , userId}) => {
    if(!projectId) {
        throw new Error("projectId is required");
    }

    if(!mongoose.Types.ObjectId.isValid(projectId)) {
        throw new Error("projectId is invalid");
    }

    if(!users) {
        throw new Error("users array is required");
    }

    if(!Array.isArray(users) || users.some(userId => !mongoose.Types.ObjectId.isValid(userId))) {
        throw new Error("Invalid userId(s) in users array")
    }

    if (!userId) {
        throw new Error("userId is required")
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new Error("Invalid userId")
    }

    const project = await projectModel.findOne({
        _id: projectId,
        users: userId
    })

    if (!project) {
        throw new Error("User not belong to this project")
    }

    const updatedProject = await projectModel.findByIdAndUpdate({
        _id : projectId
    } , {
        $pull : {
            users : {
                $in : users
            }
        }
    } , {
        new : true
    })

    return updatedProject;

}   

const deleteProject = async ({projectId , userId}) => {

    if(!projectId) {
        throw new Error("projectId is required");
    }
    if(!mongoose.Types.ObjectId.isValid(projectId)) {
        throw new Error("projectId is invalid");
    }
    if(!userId) {
        throw new Error("user is required");
    }

    try {
        return await projectModel.findOneAndDelete({
            _id: projectId,
            users: userId
        });
    } catch (error) {
        console.error('Error deleting project:', error);
        throw new Error('An error occurred while deleting the project');
    }
}    


export {
    createProject,
    getAllProjectByUserId,
    addUsersToProject,
    getProjectById,
    updateFileTree,
    removeUserFromProject,
    deleteProject
};