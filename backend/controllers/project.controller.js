import * as projectService from "../services/project.service.js";
import projectModel from "../models/project.model.js";
import {validationResult} from "express-validator";
import userModel from "../models/user.model.js";

const getAuthenticatedUserId = async (req) => {
    const user = await userModel.findOne({
        email: req.user.email
    }).select("_id");

    return user?._id;
}

const createProjectController = async (req , res) => {

    const errors = validationResult(req);

    if(!errors.isEmpty()) {
        return res.status(400).json({
            errors : errors.array()
        });
    }

    try {

        const { name } = req.body;
        const loggedInUser = await userModel.findOne({
            email : req.user.email,
        })

        const userId = loggedInUser._id; 

        const newProject = await projectService.createProject({name , userId});

        res.status(201).json({
            newProject
        });
    }
    catch (err) {
        console.log(err , "cannot create new project");
        res.status(400).json({
            error : err
        })
    }    
}

const getAllProjects = async (req , res) => {
    try {

        const loggedInUser = await userModel.findOne({
            email : req.user.email
        })

        const allUserProject = await projectService.getAllProjectByUserId({userId: loggedInUser._id});

        return res.status(200).json({
            projects : allUserProject
        });

    } catch(err) {
        console.log("error is getting all projects");
        console.log(err);
        res.status(400).json({
            error: err.message
        })
    }
}

const addUserToProject = async(req , res) => {
    const errors = validationResult(req);

    if(!errors.isEmpty()) {
        return res.status(400).json({
            errors : errors.array()
        })
    }

    try {

        const {projectId , users} = req.body;

        const loggedInUser = await userModel.findOne({
            email : req.user.email
        });


        const project = await projectService.addUsersToProject({
            projectId,
            users,
            userId : loggedInUser._id
        });

        return res.status(200).json({
            project,
        });


    } catch(err) {
        console.log(err);
        res.status(400).json({
            error : err.message
        })
    }
}

const getProjectById = async(req , res) => {
    const { projectId } = req.params;

    try {
        const userId = await getAuthenticatedUserId(req);
        if (!userId) {
            return res.status(401).json({ error: "Please authenticate" });
        }

        const project = await projectService.getProjectById({projectId, userId});
        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        return res.status(200).json({
            project
        });
        

    } catch(err) {
        console.log(err);
        res.status(400).json({
            error : err.message
        })
    }
}

const updateFileTree = async(req , res) => {
    const errors = validationResult(req);

    if(!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    try {

        const { projectId, fileTree } = req.body;
        const userId = await getAuthenticatedUserId(req);
        if (!userId) {
            return res.status(401).json({ error: "Please authenticate" });
        }

        const project = await projectService.updateFileTree({
            projectId,
            fileTree,
            userId
        })
        if (!project) {
            return res.status(404).json({ error: "Project not found" });
        }

        return res.status(200).json({
            project
        })

    } catch (err) {
        console.log(err)
        res.status(400).json({ error: err.message })
    }
}

const removeUserFromProject = async(req , res) => {
    const errors = validationResult(req);

    if(!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    try {
        const {projectId , users} = req.body;

        const loggedInUser = await userModel.findOne({
            email : req.user.email
        });

        const project = await projectService.removeUserFromProject({
            projectId,
            users,
            userId : loggedInUser._id
        })

        return res.status(200).json({
            project,
        });

    } catch (err) {
        console.log(err)
        res.status(400).json({ error: err.message })
    }
}

const deleteProjectController = async (req , res) => {
    const errors = validationResult(req);

    if(!errors.isEmpty()) {
        return res.status(400).json({
            errors : errors.array()
        });
    }

    try {

        const { projectId } = req.body;
        const userId = await getAuthenticatedUserId(req);
        if (!userId) {
            return res.status(401).json({ error: "Please authenticate" });
        }

        const removedProject = await projectService.deleteProject({projectId , userId});
        if (!removedProject) {
            return res.status(404).json({ error: "Project not found" });
        }

        res.status(201).json({
            removedProject
        });
    }
    catch (err) {
        console.log(err , "cannot delete the project");
        res.status(400).json({
            error : err
        })
    }
}

export default {
    createProjectController,
    getAllProjects,
    addUserToProject,
    getProjectById,
    updateFileTree,
    removeUserFromProject,
    deleteProjectController

}